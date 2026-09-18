import "dotenv/config";
import { swaggerUI } from "@hono/swagger-ui";
import { createRoute, OpenAPIHono, z } from "@hono/zod-openapi";
import { cors } from "hono/cors";
import { appLogger, customLogger } from "../../../libs/logger/logger";
import { verificationSessionRoutes } from "./routes/verificationSession/handler";
import { initializeConsumer } from "./services/nats";
import { natsSubscriberService } from "./services/nats-subscriber.service";
import { migratePluginData } from "./db/migrate-plugin-data";

const app = new OpenAPIHono();

if (process.env.RUN_PLUGIN_MIGRATION === "true") {
	migratePluginData().catch((err) => {
		appLogger.error("[STARTUP] Plugin data migration failed", {
			error: err instanceof Error ? err.message : "Unknown error",
		});
	});
}

// Create one using the create-api-key script.
app.openAPIRegistry.registerComponent("securitySchemes", "ApiKeyAuth", {
	type: "apiKey",
	in: "header",
	name: "X-API-Key",
	description: "API key for authentication.",
});

// async() => {
// 	try{
// 		console.log("Initializing NATS Subscribers...");
// 		await natsSubscriberService.initialize();
// 	} catch(error) {
// 		appLogger.error("[STARTUP] Failed to initialize NATS", {
// 			error: error instanceof Error ? error.message : "Unknown error",
// 		});
// 	}
// }

async function initSubscribers() {
	try {
		appLogger.info("Initializing NATS Subscribers...");
		await natsSubscriberService.initialize();
		appLogger.info("NATS Subscribers initialized");
	} catch (error) {
		appLogger.error("[STARTUP] Failed to initialize NATS", {
			error: error instanceof Error ? error.message : "Unknown error",
		});
		throw error; // optional: crash app if NATS is mandatory
	}
}

// await initSubscribers();
if ((process.env.ACTIVATE_COMSUMER ?? "true") === "true") {
	initializeConsumer();
}

app.use(customLogger());
app.use(
	"/*",
	cors({
		origin: process.env.CORS_ORIGIN || "",
		allowMethods: ["GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"],
	}),
);

// Add this before you register any routes:
app.onError((err, c) => {
	if (err instanceof SyntaxError || err instanceof TypeError) {
		// invalid JSON/validation failure
		return c.json({ error: "Bad Request", message: err.message }, 400);
	}
	// fallback for anything else
	appLogger.error("[UNHANDLED] ", { err });
	return c.json({ error: "Internal server error", message: err.message }, 500);
});

// Health check endpoint
const healthRoute = createRoute({
	method: "get",
	path: "/health",
	tags: ["Health"],
	responses: {
		200: {
			description: "Service health status",
			content: {
				"application/json": {
					schema: z.object({
						status: z.string(),
						timestamp: z.string(),
						uptime: z.number(),
					}),
				},
			},
		},
	},
});

app.openapi(healthRoute, (c) => {
	return c.json({
		status: "healthy",
		timestamp: new Date().toISOString(),
		uptime: process.uptime(),
	});
});

// Root endpoint
app.get("/", (c) => {
	return c.text("OK");
});

// Mount verification session routes
app.route("/", verificationSessionRoutes);

// OpenAPI specification
app.doc("/openapi.json", {
	openapi: "3.0.0",
	info: {
		version: "1.0.0",
		title: "Verifier Service API",
		description: "API documentation for the Verifier Service",
	},
});

// Swagger UI
app.get("/docs", swaggerUI({ url: "/openapi.json" }));

export default app;
