import { OpenAPIHono } from "@hono/zod-openapi";
import { jetstreamManager } from "@nats-io/jetstream";
import { appLogger, customLogger } from "@verifier-server/logger";
import {
	ensureStreamExists,
	getNATSConnection,
	publishToJetStream,
} from "@/services/nats";
import { credeblClient } from "../../client/credebl";
import { credeblAuthService } from "../../client-auth/credebl-auth";
import { verificationSessionRepository } from "../../db/repositories/verification-session.repository";
import { apiKeyAuthMiddleware } from "../../middleware/api-key-auth.middleware";
import { decodeJwtPayload } from "../../services/jwt.util";
import {
	createVerificationSessionRoute,
	getSessionStateRoute,
	webhookRoute,
} from "./verification-session.routes";

type ContextVariables = {
	requestId: string;
};

export const verificationSessionRoutes = new OpenAPIHono<{
	Variables: ContextVariables;
}>();

verificationSessionRoutes.use("*", customLogger());
verificationSessionRoutes.use("/verifier/presentation/*", apiKeyAuthMiddleware);

const CHECKIN_NO_BOARDINGPASS_VC = "check-ins-no-boardingPassVc";
const CHECKIN_WITH_BOARDINGPASS_VC = "check-ins-with-boardingPassVc";
const CHECK_INS = "check-ins";

verificationSessionRoutes.openapi(
	createVerificationSessionRoute,
	async (context) => {
		try {
			const requestId = context.get("requestId") as string;
			const { requestType } = context.req.valid("param");
			const body = context.req.valid("json") as {
				consentDatetimeUtc: string;
				boardingPassString?: string;
				expectedOrigins?: string[];
			};
			const { responseMode, signerMethod } = context.req.valid("query");

			appLogger.info(
				"[CREATE] Starting verification session",
				{
					requestType,
					responseMode,
					signerMethod,
					consentDatetimeUtc: body.consentDatetimeUtc,
				},
				requestId,
			);

			const token = await credeblAuthService.getBearerToken();

			const verifierId = process.env.CREDEBL_VERIFIER_ID;
			if (!verifierId) {
				appLogger.error(
					"[CONFIG] CREDEBL_VERIFIER_ID not configured",
					{},
					requestId,
				);
				return context.json(
					{
						error: "Verifier configuration error",
						message: "CREDEBL_VERIFIER_ID is not configured",
					},
					500,
				);
			}

			const responseModeValue =
				responseMode || process.env.CREDEBL_RESPONSE_MODE || "direct_post.jwt";

			const methodValue = signerMethod || process.env.CREDEBL_SIGNER_METHOD;

			let intent = requestType;
			if (requestType === CHECK_INS) {
				if (body.boardingPassString) {				
					const newLocal = CHECKIN_NO_BOARDINGPASS_VC;
					intent = newLocal;
				} else {
					intent = CHECKIN_WITH_BOARDINGPASS_VC;
				}
			}

			const isDcApiMode =
				responseModeValue === "dc_api" || responseModeValue === "dc_api.jwt";

			let expectedOriginsValue: string[] | undefined;
			if (isDcApiMode) {
				expectedOriginsValue =
					body.expectedOrigins ||
					process.env.CREDEBL_EXPECTED_ORIGINS?.split(",").filter(Boolean);

				if (!expectedOriginsValue || expectedOriginsValue.length === 0) {
					appLogger.error(
						"[VALIDATION] expectedOrigins is required for dc_api mode",
						{},
						requestId,
					);
					return context.json(
						{
							error: "Validation error",
							message:
								"expectedOrigins is required when responseMode is dc_api or dc_api.jwt",
						},
						400,
					);
				}
			}

			// biome-ignore lint/suspicious/noExplicitAny: Dynamic config object sent to CREDEBL API
			const createPresentationConfig: any = {
				verifierId,
				intent: intent,
				responseMode: responseModeValue,
			};

			// Only add requestSigner if method is specified
			if (methodValue) {
				createPresentationConfig.requestSigner = {
					method: methodValue,
				};
			}

			if (expectedOriginsValue) {
				createPresentationConfig.expectedOrigins = expectedOriginsValue;
			}

			const presentationData = await credeblClient.createPresentation(
				token,
				verifierId,
				process.env.CREDEBL_ECOSYSTEM_ID || "",
				{ ...createPresentationConfig },
			);
			const threadId =
				presentationData?.verificationSession?.authorizationRequestId;
			const openid4vp = decodeJwtPayload(
				presentationData?.verificationSession?.authorizationRequestJwt || "",
			);
			console.log("######## Presentation Data:", presentationData);
			appLogger.info(
				"[CREATE] Verification session stored",
				{ threadId },
				requestId,
			);

			const consentDatetimeUtc = new Date(body.consentDatetimeUtc);

			const sessionData: {
				id: string
				threadId: string;
				state: string;
				consentDatetimeUtc: Date;
				boardingPassString?: string;
			} = {
				id: presentationData?.verificationSession?.id || "",
				threadId,
				state: "Created",
				consentDatetimeUtc,
			};

			if (body.boardingPassString) {
				sessionData.boardingPassString = body.boardingPassString;
			}

			await verificationSessionRepository.create(sessionData);

			appLogger.info(
				"[CREATE] Verification session created in database",
				{ threadId, consentDatetimeUtc },
				requestId,
			);

			let consentDetails = {};
			if (process.env.CONSENT_REVOCATION_URI) {
				appLogger.info(
					"[CONFIG] Consent revocation configured",
					{ consentRevocationUri: process.env.CONSENT_REVOCATION_URI },
					threadId,
				);

				consentDetails = {
					revocation: {
						method: process.env.CONSENT_API_REQUEST_METHOD || "DELETE",
						url: `${process.env.CONSENT_REVOCATION_URI}${threadId}`,
					},
				};
			}
			const verifierPageUrl = `${process.env.VERIFIER_PAGE_URL}${threadId}`;

			return context.json(
				{
					sessionId: threadId,
					requestType: requestType,
					data: {
						openid4vp: openid4vp,
					},
					openid4vpUrl: presentationData?.authorizationRequest,
					consent: consentDetails,
					verifierUrl: verifierPageUrl,
				},
				201,
			);
		} catch (error) {
			const requestId = context.get("requestId") as string;
			appLogger.error(
				"[CREATE] Failed to create verification session",
				{
					error: error instanceof Error ? error.message : "Unknown error",
					stack: error instanceof Error ? error.stack : undefined,
				},
				requestId,
			);

			return context.json(
				{
					error: "Failed to create verification session",
					message: error instanceof Error ? error.message : "Unknown error",
				},
				500,
			);
		}
	},
);

verificationSessionRoutes.openapi(webhookRoute, async (context) => {
	try {
		const requestId = context.get("requestId") as string;
		const webhookPayload = await context.req.json();
		const presentationId = webhookPayload.data.id;
		const threadId = webhookPayload?.data?.authorizationRequestId;
		const state = webhookPayload?.data?.state;
		if (!threadId) {
			appLogger.error(
				"[WEBHOOK] Missing threadId in payload",
				{ payload: webhookPayload },
				requestId,
			);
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
				id: presentationId,
				threadId,
				state: state,
			},
			{
				state: state,
			},
		);

		appLogger.info(
			"[WEBHOOK] Session updated",
			{
				threadId,
				state,
			},
			requestId,
		);

		// Check if state is ResponseVerified and response hasn't been fetched yet
		if (state === "ResponseVerified" && !session.isResponseFetched) {
			try {
				appLogger.info(
					"[WEBHOOK] State is ResponseVerified, fetching presentation response",
					{
						threadId,
					},
					requestId,
				);
				const token = await credeblAuthService.getBearerToken();
				const presentationResponse =
					await credeblClient.getPresentationResponse(token, presentationId);
				appLogger.info(
					"[WEBHOOK] Presentation response fetched",
					{
						threadId,
					},
					requestId,
				);
				try {
					const validMatches = extractAttributes(presentationResponse);
					const payloadToPublish: Record<string, unknown> = {
						...validMatches,
						metadata: {
							sessionId: threadId,
						},
					};

					if (session.boardingPassString) {
						payloadToPublish.boardingPass = {
							boardingPass: {
								barcode_string: session.boardingPassString,
							},
						};
					}

					console.log("Extracted attributes to publish:", payloadToPublish);

					const streamName = process.env.STREAM_NAME ?? ""; //"photoId";//"test.subject";
					const subjectName = `${streamName}.${process.env.SUBJECT_SUBMIT ?? "submit.presentation"}`; //"photoId";//"test.subject";

					const nc = await getNATSConnection();
					const jsm = await jetstreamManager(nc);
					await ensureStreamExists(jsm, streamName);
					// Publish to JetStream for guaranteed delivery
					const jsAck = await publishToJetStream(subjectName, payloadToPublish);

					appLogger.info(
						"[WEBHOOK] Published presentation response to JetStream",
						{
							threadId,
							subject: subjectName,
							stream: jsAck.stream,
							sequence: jsAck.seq,
						},
						requestId,
					);

					// Note: JetStream guarantees message persistence
					// The actual listener acknowledgment will come via the verification.ack subscription
				} catch (natsError) {
					appLogger.error(
						"[WEBHOOK] Failed to publish presentation response to JetStream",
						{
							threadId,
							error:
								natsError instanceof Error
									? natsError.message
									: "Unknown error",
						},
						requestId,
					);
				}
			} catch (error) {
				appLogger.error(
					"[WEBHOOK] Failed to fetch presentation response",
					{
						threadId,
						error: error instanceof Error ? error.message : "Unknown error",
						stack: error instanceof Error ? error.stack : undefined,
					},
					requestId,
				);
				// Don't fail the webhook response if fetching fails
			}
		}
		return context.json(
			{ success: true, message: "Webhook received successfully" },
			200,
		);
	} catch (error) {
		const requestId = context.get("requestId") as string;
		appLogger.error(
			"[WEBHOOK] Failed to process",
			{
				error: error instanceof Error ? error.message : "Unknown error",
				stack: error instanceof Error ? error.stack : undefined,
			},
			requestId,
		);

		return context.json(
			{
				error: "Failed to process webhook",
				message: error instanceof Error ? error.message : "Unknown error",
			},
			500,
		);
	}
});

// biome-ignore lint/suspicious/noExplicitAny: <explanation>
const convertBufferToBase64 = (value: unknown): string | null => {
	if (
		value !== null &&
		typeof value === "object" &&
		(value as Record<string, unknown>).type === "Buffer" &&
		Array.isArray((value as Record<string, unknown>).data)
	) {
		const bufferData = (value as { type: string; data: number[] }).data;
		const uint8Array = new Uint8Array(bufferData);
		const base64String = btoa(
			Array.from(uint8Array, (byte) => String.fromCharCode(byte)).join("")
		);
		return `data:image/jpeg;base64,${base64String}`;
	}
	return null;
};

const portraitKeys = ["portrait", "enrolment_portrait_image"];

// Recursively walk through an object and normalize portrait fields in-place
// biome-ignore lint/suspicious/noExplicitAny: <explanation>
const normalizePortraits = (obj: Record<string, any>): void => {
	for (const key of Object.keys(obj)) {
		if (portraitKeys.includes(key)) {
			const value = obj[key];

			// Already a base64 data URL — leave it as-is
			if (typeof value === "string" && value.startsWith("data:image/")) {
				continue;
			}

			// Buffer object — convert to base64 data URL
			const converted = convertBufferToBase64(value);
			if (converted) {
				obj[key] = converted;
			}
		} else if (obj[key] !== null && typeof obj[key] === "object" && !Array.isArray(obj[key])) {
			// Recurse into nested objects
			normalizePortraits(obj[key] as Record<string, any>);
		}
	}
};

// biome-ignore lint/suspicious/noExplicitAny: <explanation>
const extractAttributes = (verificationResponse: any) => {
	const credentialMatches =
		verificationResponse.data.dcqlSubmission.credential_matches;

	const extractedData: Record<string, unknown> = {};

	// Iterate through each credential type
	for (const [credentialId, match] of Object.entries(credentialMatches)) {
		const m = match as Record<string, unknown>;
		if (
			m.success &&
			Array.isArray(m.valid_credentials) &&
			m.valid_credentials.length > 0
		) {
			const credential = m.valid_credentials[0] as
				| Record<string, unknown>
				| undefined;
			if (credential?.claims) {
				const claims = credential.claims as Record<string, unknown>;
				if (claims.success && Array.isArray(claims.valid_claim_sets)) {
					claims.valid_claim_sets.forEach((claimSet: unknown) => {
						const cs = claimSet as Record<string, unknown>;
						if (cs.success) {
							extractedData[credentialId] = cs.output;
						}
					});
				}
			}
		}
	}

	// Recursively normalize portrait fields anywhere in the extracted data
	normalizePortraits(extractedData as Record<string, any>);

	return extractedData;
};

// verificationSessionRoutes.openapi(notifyRoute, async (context) => {
// 	try {
// 		const requestId = context.get("requestId") as string;
// 		const { sessionId } = context.req.valid("param");
// 		const { eventType } = context.req.valid("query");

// 		appLogger.info(
// 			"[NOTIFY] Publishing notification",
// 			{ sessionId, eventType },
// 			requestId,
// 		);

// 		const notifyStream = process.env.STREAM_NOTIFY ?? "notify";
// 		const airportCode = process.env.AIRPORT_CODE ?? "";

// 		let subjectName: string;

// 		// Build subject name based on eventType
// 		switch (eventType) {
// 			case "DATA_DELIVERED":
// 				subjectName = `${notifyStream}.${process.env.SUBJECT_PRESENTATION}.${process.env.SUBJECT_ACK}.${airportCode}.${sessionId}`;
// 				break;
// 			case "DATA_PURGED":
// 				subjectName = `${notifyStream}.${process.env.SUBJECT_PRESENTATION}.${process.env.SUBJECT_PURGED ?? "purged"}.${airportCode}.${sessionId}`;
// 				break;
// 			case "CONSENT_REVOKED":
// 				subjectName = `${notifyStream}.${process.env.SUBJECT_CONSENT}.${process.env.SUBJECT_REVOKED ?? "revoked"}.${airportCode}.${sessionId}`;
// 				break;
// 			default:
// 				throw new Error(`Unknown eventType: ${eventType}`);
// 		}

// 		appLogger.info(
// 			"[NOTIFY] Publishing to subject",
// 			{ subjectName, eventType },
// 			requestId,
// 		);

// 		const ack = await publishToJetStream(subjectName, {
// 			sessionId,
// 			timestamp: new Date().toISOString(),
// 			type: eventType,
// 		});

// 		appLogger.info(
// 			"[NOTIFY] Notification published successfully",
// 			{
// 				sessionId,
// 				eventType,
// 				stream: ack.stream,
// 				sequence: ack.seq,
// 			},
// 			requestId,
// 		);

// 		return context.json(
// 			{
// 				success: true,
// 				message: `${eventType} notification published successfully`,
// 				stream: ack.stream,
// 				sequence: ack.seq,
// 			},
// 			200,
// 		);
// 	} catch (error) {
// 		const requestId = context.get("requestId") as string;
// 		appLogger.error(
// 			"[NOTIFY] Failed to publish notification",
// 			{
// 				error: error instanceof Error ? error.message : "Unknown error",
// 				stack: error instanceof Error ? error.stack : undefined,
// 			},
// 			requestId,
// 		);

// 		return context.json(
// 			{
// 				error: "Failed to publish notification",
// 				message: error instanceof Error ? error.message : "Unknown error",
// 			},
// 			500,
// 		);
// 	}
// });

verificationSessionRoutes.openapi(getSessionStateRoute, async (context) => {
	try {
		const requestId = context.get("requestId") as string;
		const { sessionId } = context.req.valid("param");

		appLogger.info(
			"[GET_SESSION_STATE] Getting session state",
			{ sessionId },
			requestId,
		);

		const session =
			await verificationSessionRepository.getByThreadId(sessionId);

		if (!session) {
			appLogger.error(
				"[GET_SESSION_STATE] Session not found",
				{ sessionId },
				requestId,
			);
			return context.json(
				{
					error: "Session not found",
					message: `No session found with sessionId: ${sessionId}`,
				},
				404,
			);
		}

		let presentationDetails: Record<string, unknown> | undefined;

		if (session.state === "ResponseVerified") {
			appLogger.info(
				"[GET_SESSION_STATE] State is ResponseVerified, fetching presentation details",
				{ sessionId },
				requestId,
			);

			const token = await credeblAuthService.getBearerToken();
			const presentationResponse = await credeblClient.getPresentationResponse(
				token,
				session.id,
			);

			presentationDetails = extractAttributes(presentationResponse);

			appLogger.info(
				"[GET_SESSION_STATE] Presentation details fetched",
				{ sessionId },
				requestId,
			);
		}

		return context.json(
			{
				sessionId: session.threadId,
				state: session.state,
				// presentationDetails,
			},
			200,
		);
	} catch (error) {
		const requestId = context.get("requestId") as string;
		appLogger.error(
			"[GET_SESSION_STATE] Failed to get session state",
			{
				error: error instanceof Error ? error.message : "Unknown error",
				stack: error instanceof Error ? error.stack : undefined,
			},
			requestId,
		);

		return context.json(
			{
				error: "Failed to get session state",
				message: error instanceof Error ? error.message : "Unknown error",
			},
			500,
		);
	}
});
