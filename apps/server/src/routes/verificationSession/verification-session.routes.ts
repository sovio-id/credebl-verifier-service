import { createRoute, z } from "@hono/zod-openapi";
import {
	CreateVerificationSessionResponseSchema,
	ErrorSchema,
	GetSessionStateResponseSchema,
	NotificationEventType,
	RequestSignerMethodEnum,
	ResponseModeEnum,
	WebhookPayloadSchema,
	WebhookResponseSchema,
} from "./schema";

export const createVerificationSessionRoute = createRoute({
	method: "post",
	path: "/verifier/presentation/{requestType}",
	tags: ["Verification Sessions"],
	summary: "Create a new verification session",
	description:
		"Creates a new verification session with the specified intent and verification template",
	security: [{ ApiKeyAuth: [] }],
	request: {
		params: z.object({
			requestType: z.string().openapi({
				param: {
					name: "requestType",
					in: "path",
				},
				description:
					"The requestType parameter determines the type of verification.",
				example: "check-ins",
			}),
		}),
		body: {
			content: {
				"application/json": {
					schema: z.object({
						consentDatetimeUtc: z.string().datetime().openapi({
							description: "Consent datetime in ISO 8601 format",
							example: "2025-08-03T15:30:00Z",
						}),
						pluginParams: z
							.record(z.string(), z.any())
							.optional()
							.openapi({
								description:
									"Plugin-specific parameters passed to configured plugins",
								example: { customField: "customValue" },
							}),
						expectedOrigins: z
							.array(z.string())
							.optional()
							.openapi({
								description: "List of allowed origins for DC API response mode",
								example: ["https://example.com", "https://app.example.com"],
							}),
					}),
				},
			},
		},
		query: z.object({
			responseMode: ResponseModeEnum.optional().openapi({
				description: "Response mode for the verification session",
				example: "direct_post.jwt",
			}),
			signerMethod: RequestSignerMethodEnum.optional().openapi({
				description: "Request signer method (DID, X509_P256, X509_ED25519)",
				example: "DID",
			}),
		}),
	},
	responses: {
		201: {
			description: "Verification session created successfully",
			content: {
				"application/json": {
					schema: CreateVerificationSessionResponseSchema,
				},
			},
		},
		400: {
			description:
				"Bad request - Invalid appIdentifierId or request parameters",
			content: {
				"application/json": {
					schema: ErrorSchema,
				},
			},
		},
		404: {
			description: "Not found - Resource not found",
			content: {
				"application/json": {
					schema: ErrorSchema,
				},
			},
		},
		500: {
			description: "Internal server error",
			content: {
				"application/json": {
					schema: ErrorSchema,
				},
			},
		},
	},
});

export const webhookRoute = createRoute({
	method: "post",
	path: "/webhook",
	tags: ["Webhooks"],
	summary: "Receive webhook from presentation session",
	description:
		"Endpoint to receive webhook notifications from CREDEBL presentation sessions",
	// hide: true,
	request: {
		body: {
			content: {
				"application/json": {
					schema: WebhookPayloadSchema,
				},
			},
		},
	},
	responses: {
		200: {
			description: "Webhook received successfully",
			content: {
				"application/json": {
					schema: WebhookResponseSchema,
				},
			},
		},
		400: {
			description: "Bad request - Invalid webhook payload",
			content: {
				"application/json": {
					schema: ErrorSchema,
				},
			},
		},
		500: {
			description: "Internal server error",
			content: {
				"application/json": {
					schema: ErrorSchema,
				},
			},
		},
	},
});

// export const notifyRoute = createRoute({
// 	method: "post",
// 	path: "/api/verification-session/{sessionId}/notify",
// 	tags: ["Verification Sessions"],
// 	summary: "Send notification for verification session",
// 	description:
// 		"Publish a notification to JetStream for the verification session",
// 	security: [{ ApiKeyAuth: [] }],
// 	request: {
// 		params: z.object({
// 			sessionId: z.string().openapi({
// 				param: {
// 					name: "sessionId",
// 					in: "path",
// 				},
// 				description: "Session ID",
// 				example: "session-123",
// 			}),
// 		}),
// 		query: z.object({
// 			eventType: NotificationEventType.openapi({
// 				description:
// 					"Type of notification event (DATA_DELIVERED, DATA_PURGED, CONSENT_REVOKED)",
// 				example: "DATA_DELIVERED",
// 			}),
// 		}),
// 	},
// 	responses: {
// 		200: {
// 			description: "Notification published successfully",
// 			content: {
// 				"application/json": {
// 					schema: z.object({
// 						success: z.boolean(),
// 						message: z.string(),
// 						stream: z.string().optional(),
// 						sequence: z.number().optional(),
// 					}),
// 				},
// 			},
// 		},
// 		400: {
// 			description: "Bad request - Invalid sessionId or eventType",
// 			content: {
// 				"application/json": {
// 					schema: ErrorSchema,
// 				},
// 			},
// 		},
// 		500: {
// 			description: "Internal server error",
// 			content: {
// 				"application/json": {
// 					schema: ErrorSchema,
// 				},
// 			},
// 		},
// 	},
// });

export const getSessionStateRoute = createRoute({
	method: "get",
	path: "/verifier/presentation/{sessionId}",
	tags: ["Verification Sessions"],
	summary: "Get verification session state",
	description: "Retrieve the state of a verification session by sessionId",
	security: [{ ApiKeyAuth: [] }],
	request: {
		params: z.object({
			sessionId: z.string().openapi({
				param: {
					name: "sessionId",
					in: "path",
				},
				description: "Session ID", //(threadId)
				example: "session-123",
			}),
		}),
	},
	responses: {
		200: {
			description: "Session state retrieved successfully",
			content: {
				"application/json": {
					schema: GetSessionStateResponseSchema,
				},
			},
		},
		404: {
			description: "Session not found",
			content: {
				"application/json": {
					schema: ErrorSchema,
				},
			},
		},
		500: {
			description: "Internal server error",
			content: {
				"application/json": {
					schema: ErrorSchema,
				},
			},
		},
	},
});
