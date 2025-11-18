import "dotenv/config";
import { OpenAPIHono } from "@hono/zod-openapi";
import { cors } from "hono/cors";
import { swaggerUI } from "@hono/swagger-ui";
import { createRoute, z } from "@hono/zod-openapi";
import { verificationPurposeRoutes } from "./routes/verificationPurpose/handler";
import { customLogger } from "../../../libs/logger/logger";
import { verificationSessionRoutes } from "./routes/verificationSession/handler";

const app = new OpenAPIHono();

app.use(customLogger());
app.use(
	"/*",
	cors({
		origin: process.env.CORS_ORIGIN || "",
		allowMethods: ["GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"],
	}),
);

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

// Mount verification purpose routes
app.route("/", verificationPurposeRoutes);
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
