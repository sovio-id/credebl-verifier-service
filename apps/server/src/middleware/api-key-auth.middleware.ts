import { appLogger } from "@verifier-server/logger";
import type { MiddlewareHandler } from "hono";
import { apiKeyRepository } from "../db/repositories/api-key.repository";
import { hashApiKey } from "../services/api-key.util";

export const apiKeyAuthMiddleware: MiddlewareHandler = async (c, next) => {
	const apiKeyHeader = c.req.header("X-API-Key");

	if (!apiKeyHeader) {
		appLogger.warn("[API_KEY] Missing X-API-Key header", {
			path: c.req.path,
			method: c.req.method,
		});
		return c.json(
			{
				error: "Unauthorized",
				message: "Missing X-API-Key header",
			},
			401,
		);
	}

	try {
		const keyHash = await hashApiKey(apiKeyHeader);
		const validKey = await apiKeyRepository.validateKey(keyHash);

		if (!validKey) {
			appLogger.warn("[API_KEY] Invalid API key", {
				path: c.req.path,
				method: c.req.method,
			});
			return c.json(
				{
					error: "Unauthorized",
					message: "Invalid or expired API key",
				},
				401,
			);
		}

		await apiKeyRepository.updateLastUsed(validKey.id);

		c.set("apiKeyId", validKey.id);
		c.set("apiKeyName", validKey.name);
		c.set("apiKeyScopes", validKey.scopes);

		appLogger.debug("[API_KEY] Authenticated", {
			apiKeyId: validKey.id,
			apiKeyName: validKey.name,
			path: c.req.path,
		});

		await next();
	} catch (error) {
		appLogger.error("[API_KEY] Authentication error", {
			error: error instanceof Error ? error.message : "Unknown error",
			path: c.req.path,
		});
		return c.json(
			{
				error: "Internal server error",
				message: "Authentication failed",
			},
			500,
		);
	}
};
