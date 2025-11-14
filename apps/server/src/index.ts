import "dotenv/config";
import { OpenAPIHono } from "@hono/zod-openapi";
import { cors } from "hono/cors";
import { logger } from "hono/logger";
import { swaggerUI } from "@hono/swagger-ui";
import { createRoute, z } from "@hono/zod-openapi";
// import { initializeDatabase } from "./db";

// // Initialize database on app start
// initializeDatabase();

const app = new OpenAPIHono();

app.use(logger());
app.use(
	"/*",
	cors({
		origin: process.env.CORS_ORIGIN || "",
		allowMethods: ["GET", "POST", "OPTIONS"],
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
