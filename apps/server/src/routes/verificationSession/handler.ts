import { OpenAPIHono } from "@hono/zod-openapi";
import { createVerificationSessionRoute, webhookRoute } from "./verification-session.routes";
import { customLogger, appLogger } from "@verifier-server/logger";
import { credeblClient } from "../../client/credebl";
import { credeblAuthService } from "../../client-auth/credebl-auth";
import { appIdentifierRepository } from "../../db/repositories/app-identifier.repository";
import { verificationPurposeRepository } from "../../db/repositories/verification-purpose.repository";

type ContextVariables = {
	requestId: string;
};

export const verificationSessionRoutes = new OpenAPIHono<{ Variables: ContextVariables }>();

verificationSessionRoutes.use("*", customLogger());
verificationSessionRoutes.openapi(createVerificationSessionRoute, async (context) => {
	try {
		const requestId = context.get('requestId') as string;
		const { intent, appIdentifierId } = context.req.valid('query');

		appLogger.info("[CREATE] Starting verification session", { intent, appIdentifierId }, requestId);

		const appIdentifierExists = await appIdentifierRepository.existsByIdentifier(appIdentifierId);
		if (!appIdentifierExists) {
			appLogger.error("[VALIDATE] Invalid appIdentifierId", { appIdentifierId }, requestId);
			return context.json(
				{
					error: "Invalid appIdentifierId",
					message: `AppIdentifier with id '${appIdentifierId}' does not exist`,
				},
				400,
			);
		}

		const token = await credeblAuthService.getBearerToken();

		const verificationPurpose = await verificationPurposeRepository.getByIntent(intent as any);
		if (!verificationPurpose) {
			appLogger.error("[FETCH] Verification purpose not found", { intent }, requestId);
			return context.json(
				{
					error: "Verification purpose not found",
					message: `No verification purpose found for intent '${intent}'`,
				},
				404,
			);
		}

		const verifierId = process.env.CREDEBL_VERIFIER_ID;
		if (!verifierId) {
			appLogger.error("[CONFIG] CREDEBL_VERIFIER_ID not configured", {}, requestId);
			return context.json(
				{
					error: "Verifier configuration error",
					message: "CREDEBL_VERIFIER_ID is not configured",
				},
				500,
			);
		}

		const presentationData = await credeblClient.createPresentation(
			token,
			verifierId,
			verificationPurpose.proof
		);

		appLogger.info("[CREATE] Presentation created", { threadId: presentationData.threadId }, requestId);

		return context.json(
			{
				id: presentationData.threadId,
				intent,
				proof: presentationData,
			},
			201,
		);
	} catch (error) {
		const requestId = context.get('requestId') as string;
		appLogger.error("[CREATE] Failed to create verification session", {
			error: error instanceof Error ? error.message : "Unknown error",
			stack: error instanceof Error ? error.stack : undefined,
		}, requestId);

		return context.json(
			{
				error: "Failed to create verification session",
				message: error instanceof Error ? error.message : "Unknown error",
			},
			500,
		);
	}
});

verificationSessionRoutes.openapi(webhookRoute, async (context) => {
	try {
		const requestId = context.get('requestId') as string;
		const webhookPayload = await context.req.json();

		appLogger.info("[WEBHOOK] Received", {
			threadId: webhookPayload.threadId,
			state: webhookPayload.state,
		}, requestId);

		return context.json({ success: true, message: "Webhook received successfully" }, 200);
	} catch (error) {
		const requestId = context.get('requestId') as string;
		appLogger.error("[WEBHOOK] Failed to process", {
			error: error instanceof Error ? error.message : "Unknown error",
		}, requestId);

		return context.json(
			{
				error: "Failed to process webhook",
				message: error instanceof Error ? error.message : "Unknown error",
			},
			500,
		);
	}
});