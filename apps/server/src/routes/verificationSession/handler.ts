import { OpenAPIHono } from "@hono/zod-openapi";
import { createVerificationSessionRoute, webhookRoute } from "./verification-session.routes";
import { customLogger, appLogger } from "@verifier-server/logger";
import { credeblClient } from "../../client/credebl";
import { credeblAuthService } from "../../client-auth/credebl-auth";
import { appIdentifierRepository } from "../../db/repositories/app-identifier.repository";
import { verificationPurposeRepository } from "../../db/repositories/verification-purpose.repository";
import { verificationSessionRepository } from "../../db/repositories/verification-session.repository";
import { natsClient } from "../../services/nats-client.service";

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
			verificationPurpose.verificationTemplate
		);
		
		appLogger.info("[CREATE] Verification session stored", { threadId: presentationData.threadId }, requestId);

		return context.json(
			{
				id: presentationData.threadId,
				intent: intent as any,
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

		const threadId = webhookPayload?.data?.id || webhookPayload?.data?.authorizationRequestId;
		const state = webhookPayload?.data?.state;

		appLogger.info("[WEBHOOK] Received", {
			threadId,
			state,
			payload: webhookPayload,
		}, requestId);

		if (!threadId) {
			appLogger.error("[WEBHOOK] Missing threadId in payload", { payload: webhookPayload }, requestId);
			return context.json(
				{
					error: "Invalid webhook payload",
					message: "Missing threadId in webhook payload",
				},
				400,
			);
		}

		const session = await verificationSessionRepository.upsertByThreadId(
			threadId,
			{
				threadId,
				state: state,
			},
			{
				state: state,
			}
		);

		appLogger.info("[WEBHOOK] Session updated", {
			threadId,
			state,
		}, requestId);

		// Check if state is ResponseVerified and response hasn't been fetched yet
		if (state === "ResponseVerified" && !session.isResponseFetched) {
			try {
				appLogger.info("[WEBHOOK] State is ResponseVerified, fetching presentation response", {
					threadId,
				}, requestId);

				const token = await credeblAuthService.getBearerToken();
				const presentationResponse = await credeblClient.getPresentationResponse(
					token,
					threadId
				);

				appLogger.info("[WEBHOOK] Presentation response fetched", {
					threadId,
				}, requestId);

				// // Mark as fetched
				// await verificationSessionRepository.update(session.id, {
				// 	isResponseFetched: true,
				// 	responseFetchedAt: new Date(),
				// });

				// Publish presentation response to NATS
				try {
					await natsClient.publish("test.subject", presentationResponse);
					appLogger.info("[WEBHOOK] Published presentation response to NATS", {
						threadId,
						subject: "test.subject",
					}, requestId);
				} catch (natsError) {
					appLogger.error("[WEBHOOK] Failed to publish presentation response to NATS", {
						threadId,
						error: natsError instanceof Error ? natsError.message : "Unknown error",
					}, requestId);
				}
			} catch (error) {
				appLogger.error("[WEBHOOK] Failed to fetch presentation response", {
					threadId,
					error: error instanceof Error ? error.message : "Unknown error",
					stack: error instanceof Error ? error.stack : undefined,
				}, requestId);
				// Don't fail the webhook response if fetching fails
			}
		} else {
			// For other states, publish webhook payload to NATS
			try {
				await natsClient.publish("test.subject", webhookPayload);
				appLogger.info("[WEBHOOK] Published webhook to NATS", {
					threadId,
					subject: "test.subject",
				}, requestId);
			} catch (natsError) {
				appLogger.error("[WEBHOOK] Failed to publish to NATS", {
					threadId,
					error: natsError instanceof Error ? natsError.message : "Unknown error",
				}, requestId);
				// Don't fail the webhook response if NATS publish fails
			}
		}

		return context.json({ success: true, message: "Webhook received successfully" }, 200);
	} catch (error) {
		const requestId = context.get('requestId') as string;
		appLogger.error("[WEBHOOK] Failed to process", {
			error: error instanceof Error ? error.message : "Unknown error",
			stack: error instanceof Error ? error.stack : undefined,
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