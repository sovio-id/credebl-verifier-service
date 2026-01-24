import { OpenAPIHono } from "@hono/zod-openapi";
import { createVerificationSessionRoute, webhookRoute, consnetRevocationRoute, notifyRoute } from "./verification-session.routes";
import { customLogger, appLogger } from "@verifier-server/logger";
import { credeblClient } from "../../client/credebl";
import { credeblAuthService } from "../../client-auth/credebl-auth";
import { verificationSessionRepository } from "../../db/repositories/verification-session.repository";
import { ensureStreamExists, publishToJetStream } from "@/services/nats";

type ContextVariables = {
	requestId: string;
};

export const verificationSessionRoutes = new OpenAPIHono<{ Variables: ContextVariables }>();

verificationSessionRoutes.use("*", customLogger());
verificationSessionRoutes.openapi(createVerificationSessionRoute, async (context) => {
	try {
		const requestId = context.get('requestId') as string;
		const { intent, responseMode, signerMethod } = context.req.valid('query');
		// const verificationTemplate = await context.req.json();

		appLogger.info("[CREATE] Starting verification session", { intent, responseMode, signerMethod }, requestId);

		const token = await credeblAuthService.getBearerToken();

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

		const responseModeValue = responseMode || process.env.CREDEBL_RESPONSE_MODE || "direct_post.jwt";
		
		const methodValue = signerMethod || process.env.CREDEBL_SIGNER_METHOD;
		
		const createPresentationConfig: any = { 
			verifierId,
			intent,			
			"responseMode": responseModeValue,
		};
		
		// Only add requestSigner if method is specified
		if (methodValue) {
			createPresentationConfig.requestSigner = {
				"method": methodValue
			};
		}
		const presentationData = await credeblClient.createPresentation(
			token,
			verifierId,
			{...createPresentationConfig} 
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
		const presentationId = webhookPayload.data.id
		const threadId = webhookPayload?.data?.authorizationRequestId;
		const state = webhookPayload?.data?.state;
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
					presentationId
				);
				appLogger.info("[WEBHOOK] Presentation response fetched", {
					threadId,
				}, requestId);
				try {
					const validMatches = presentationResponse.data.dcqlSubmission.valid_matches;
					const payloadToPublish = {
						...validMatches,
						metadata: {
							threadId
						}
					}

					const streamName = process.env.STREAM_NAME??""; //"photoId";//"test.subject";
					const subjectName = `${streamName}.${process.env.SUBJECT_SUBMIT??"submit.presentation"}`; //"photoId";//"test.subject";
					
					//await ensureStreamExists(streamName);
					// Publish to JetStream for guaranteed delivery
					const jsAck = await publishToJetStream(subjectName, payloadToPublish);					

					appLogger.info("[WEBHOOK] Published presentation response to JetStream", {
						threadId,
						subject: streamName,
						stream: jsAck.stream,
						sequence: jsAck.seq,
					}, requestId);

					// Note: JetStream guarantees message persistence
					// The actual listener acknowledgment will come via the verification.ack subscription
				} catch (natsError) {
					appLogger.error("[WEBHOOK] Failed to publish presentation response to JetStream", {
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

verificationSessionRoutes.openapi(notifyRoute, async (context) => {
	try {
		const requestId = context.get('requestId') as string;
		const { sessionId } = context.req.valid('param');
		const { eventType } = context.req.valid('query');

		appLogger.info("[NOTIFY] Publishing notification", { sessionId, eventType }, requestId);

		const notifyStream = process.env.STREAM_NOTIFY ?? "notify";
		const airportCode = process.env.AIRPORT_CODE ?? "";

		let subjectName: string;

		// Build subject name based on eventType
		switch (eventType) {
			case "DATA_DELIVERED":
				subjectName = `${notifyStream}.${process.env.SUBJECT_PRESENTATION}.${process.env.SUBJECT_ACK}.${airportCode}.${sessionId}`;
				break;
			case "DATA_PURGED":
				subjectName = `${notifyStream}.${process.env.SUBJECT_PRESENTATION}.${process.env.SUBJECT_PURGED ?? "purged"}.${airportCode}.${sessionId}`;
				break;
			case "CONSENT_REVOKED":
				subjectName = `${notifyStream}.${process.env.SUBJECT_CONSENT}.${process.env.SUBJECT_REVOKED ?? "revoked"}.${airportCode}.${sessionId}`;
				break;
			default:
				throw new Error(`Unknown eventType: ${eventType}`);
		}

		appLogger.info("[NOTIFY] Publishing to subject", { subjectName, eventType }, requestId);

		const ack = await publishToJetStream(subjectName, {
			sessionId,
			timestamp: new Date().toISOString(),
			type: eventType,
		});

		appLogger.info("[NOTIFY] Notification published successfully", {
			sessionId,
			eventType,
			stream: ack.stream,
			sequence: ack.seq,
		}, requestId);

		return context.json(
			{
				success: true,
				message: `${eventType} notification published successfully`,
				stream: ack.stream,
				sequence: ack.seq,
			},
			200,
		);
	} catch (error) {
		const requestId = context.get('requestId') as string;
		appLogger.error("[NOTIFY] Failed to publish notification", {
			error: error instanceof Error ? error.message : "Unknown error",
			stack: error instanceof Error ? error.stack : undefined,
		}, requestId);

		return context.json(
			{
				error: "Failed to publish notification",
				message: error instanceof Error ? error.message : "Unknown error",
			},
			500,
		);
	}
});

verificationSessionRoutes.openapi(consnetRevocationRoute, async (context) => {
	try {
		const requestId = context.get('requestId') as string;
		const { sessionId } = context.req.valid('param');

		appLogger.info("[REVOKE_CONSENT] Publishing request for consent revocation", { sessionId }, requestId);

		const presentationStream = process.env.STREAM_NAME ?? "presentation";
		const subjectConsentRevocation = `${process.env.SUBJECT_CONSENT ?? "consent"}.${process.env.SUBJECT_REVOKE ?? "revoke"}`;

		const subjectName = `${presentationStream}.${subjectConsentRevocation}`;

		appLogger.info("[REVOKE_CONSENT] Publishing to subject", { subjectName }, requestId);

		const ack = await publishToJetStream(subjectName, {
			sessionId,
			timestamp: new Date().toISOString()
		});

		appLogger.info("[REVOKE_CONSENT] Consent revocation request published successfully", {
			sessionId,
			stream: ack.stream,
			sequence: ack.seq,
		}, requestId);

		return context.json(
			{
				success: true,
				message: "Consent revocation request published successfully",
				stream: ack.stream,
				sequence: ack.seq,
			},
			200,
		);
	} catch (error) {
		const requestId = context.get('requestId') as string;
		appLogger.error("[REVOKE_CONSENT] Failed to publish consent revocation request", {
			error: error instanceof Error ? error.message : "Unknown error",
			stack: error instanceof Error ? error.stack : undefined,
		}, requestId);

		return context.json(
			{
				error: "Failed to publish consent revocation request",
				message: error instanceof Error ? error.message : "Unknown error",
			},
			500,
		);
	}
});