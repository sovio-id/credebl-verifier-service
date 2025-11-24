import { OpenAPIHono } from "@hono/zod-openapi";
import type { VerificationIntent } from "@prisma/client";
import { verificationPurposeRepository } from "../../db/repositories/verification-purpose.repository";
import { createVerificationPurposeRoute, getAllVerificationPurposesRoute, getVerificationPurposeByIdRoute, updateVerificationPurposeRoute, deleteVerificationPurposeRoute } from "./verification-purpose.routes";
import { customLogger, appLogger } from "@verifier-server/logger";

type ContextVariables = {
	requestId: string;
};

export const verificationPurposeRoutes = new OpenAPIHono<{ Variables: ContextVariables }>();
verificationPurposeRoutes.use("*", customLogger());

verificationPurposeRoutes.openapi(createVerificationPurposeRoute, async (context) => {
	try {
		const body = context.req.valid("json");
		const requestId = context.get('requestId') as string;
		appLogger.info("[CREATE] Creating verification purpose", {
			intent: body.intent,
			hasVerificationTemplate: !!body.verificationTemplate,
		}, requestId);
		const existingPurpose = await verificationPurposeRepository.getByIntent(body.intent);

		if (existingPurpose) {
			appLogger.warn("[CREATE] Verification purpose with this intent already exists", {
				intent: body.intent,
				existingId: existingPurpose.id,
			}, requestId);

			return context.json(
				{
					error: "Intent already exists",
					message: `Verification purpose with intent '${body.intent}' already exists`,
				},
				409,
			);
		}

		const purpose = await verificationPurposeRepository.create({
			intent: body.intent as VerificationIntent,
			verificationTemplate: body.verificationTemplate as JSON,
		});
		appLogger.info("[CREATE] Verification purpose created successfully", {
			id: purpose.id,
			intent: purpose.intent,
		}, requestId);

		return context.json(purpose, 201);

	} catch (error) {
		const requestId = context.get('requestId') as string;
		appLogger.error("[CREATE] Error creating verification purpose", {
			error: error instanceof Error ? error.message : "Unknown error",
			stack: error instanceof Error ? error.stack : undefined,
		}, requestId);

		return context.json(
			{
				error: "Failed to create verification purpose",
				message: error instanceof Error ? error.message : "Unknown error",
			},
			500,
		);
	}
});

verificationPurposeRoutes.openapi(getAllVerificationPurposesRoute, async (context) => {
	try {
		const query = context.req.valid("query");
		const requestId = context.get('requestId') as string;

		const filter = query.intent ? { intent: query.intent as VerificationIntent } : undefined;

		appLogger.info("[GET_ALL] Fetching verification purposes", { filter }, requestId);

		const purposes = await verificationPurposeRepository.getAll(filter);

		appLogger.info("[GET_ALL] Successfully fetched verification purposes", {
			count: purposes.length
		}, requestId);

		return context.json(purposes, 200);
	} catch (error) {
		const requestId = context.get('requestId') as string;

		appLogger.error("[GET_ALL] Error fetching verification purposes", {
			error: error instanceof Error ? error.message : "Unknown error",
			stack: error instanceof Error ? error.stack : undefined,
		}, requestId);

		return context.json(
			{
				error: "Failed to fetch verification purposes",
				message: error instanceof Error ? error.message : "Unknown error",
			},
			500,
		);
	}
});

verificationPurposeRoutes.openapi(getVerificationPurposeByIdRoute, async (context) => {
	try {
		const { id } = context.req.valid("param");
		const requestId = context.get('requestId') as string;

		appLogger.info("[GET_BY_ID] Fetching verification purpose", { id }, requestId);

		const purpose = await verificationPurposeRepository.getById(id);

		if (!purpose) {
			appLogger.warn("[GET_BY_ID] Verification purpose not found", { id }, requestId);

			return context.json(
				{
					error: "Not found",
					message: `Verification purpose with ID ${id} not found`,
				},
				404,
			);
		}

		appLogger.info("[GET_BY_ID] Successfully fetched verification purpose", {
			id: purpose.id,
			intent: purpose.intent,
		}, requestId);

		return context.json(purpose, 200);
	} catch (error) {
		const requestId = context.get('requestId') as string;

		appLogger.error("[GET_BY_ID] Error fetching verification purpose", {
			error: error instanceof Error ? error.message : "Unknown error",
			stack: error instanceof Error ? error.stack : undefined,
		}, requestId);

		return context.json(
			{
				error: "Failed to fetch verification purpose",
				message: error instanceof Error ? error.message : "Unknown error",
			},
			500,
		);
	}
});

verificationPurposeRoutes.openapi(updateVerificationPurposeRoute, async (context) => {
	try {
		const { id } = context.req.valid("param");
		const body = context.req.valid("json");
		const requestId = context.get('requestId') as string;

		appLogger.info("[UPDATE] Updating verification purpose", {
			id,
			updates: {
				intent: body.intent,
				hasVerificationTemplate: body.verificationTemplate !== undefined,
			},
		}, requestId);

		// Check if the purpose exists
		const exists = await verificationPurposeRepository.exists(id);
		if (!exists) {
			appLogger.warn("[UPDATE] Verification purpose not found", { id }, requestId);

			return context.json(
				{
					error: "Not found",
					message: `Verification purpose with ID ${id} not found`,
				},
				404,
			);
		}

		const updateData: { intent?: VerificationIntent; verificationTemplate?: any } = {};
		if (body.intent) updateData.intent = body.intent as VerificationIntent;
		if (body.verificationTemplate !== undefined) updateData.verificationTemplate = body.verificationTemplate as any;

		const purpose = await verificationPurposeRepository.update(id, updateData);

		appLogger.info("[UPDATE] Successfully updated verification purpose", {
			id: purpose.id,
			intent: purpose.intent,
		}, requestId);

		return context.json(purpose, 200);
	} catch (error) {
		const requestId = context.get('requestId') as string;

		appLogger.error("[UPDATE] Error updating verification purpose", {
			error: error instanceof Error ? error.message : "Unknown error",
			stack: error instanceof Error ? error.stack : undefined,
		}, requestId);

		return context.json(
			{
				error: "Failed to update verification purpose",
				message: error instanceof Error ? error.message : "Unknown error",
			},
			500,
		);
	}
});

verificationPurposeRoutes.openapi(deleteVerificationPurposeRoute, async (context) => {
	try {
		const { id } = context.req.valid("param");
		const requestId = context.get('requestId') as string;

		appLogger.info("[DELETE] Deleting verification purpose", { id }, requestId);

		// Check if the purpose exists
		const exists = await verificationPurposeRepository.exists(id);
		if (!exists) {
			appLogger.warn("[DELETE] Verification purpose not found", { id }, requestId);

			return context.json(
				{
					error: "Not found",
					message: `Verification purpose with ID ${id} not found`,
				},
				404,
			);
		}

		const deletedPurpose = await verificationPurposeRepository.delete(id);

		appLogger.info("[DELETE] Successfully deleted verification purpose", {
			id: deletedPurpose.id,
		}, requestId);

		return context.json(
			{
				message: "Verification purpose deleted successfully",
				deletedPurpose,
			},
			200,
		);
	} catch (error) {
		const requestId = context.get('requestId') as string;

		appLogger.error("[DELETE] Error deleting verification purpose", {
			error: error instanceof Error ? error.message : "Unknown error",
			stack: error instanceof Error ? error.stack : undefined,
		}, requestId);

		return context.json(
			{
				error: "Failed to delete verification purpose",
				message: error instanceof Error ? error.message : "Unknown error",
			},
			500,
		);
	}
});
