import { createRoute, z } from "@hono/zod-openapi";
import { ErrorSchema, VerificationSessionResponseSchema, WebhookPayloadSchema, WebhookResponseSchema, ResponseModeEnum, RequestSignerMethodEnum } from "./schema";

export const createVerificationSessionRoute = createRoute({
	method: "post",
	path: "/api/verification-session",
	tags: ["Verification Sessions"],
	summary: "Create a new verification session",
	description: "Creates a new verification session with the specified intent and verification template",
	request: {
		query: z.object({
			intent: z.string().openapi({
				description: "Verification intent type",
				example: "WEB_CHECKING",
			}),
			responseMode: ResponseModeEnum.default("direct_post.jwt").openapi({
				description: "Response mode for the verification session",
				example: "direct_post.jwt",
			}),
			signerMethod: RequestSignerMethodEnum.optional().openapi({
				description: "Request signer method (DID, X509_P256, X509_ED25519)",
				example: "DID",
			}),
			// ,appIdentifierId: z.string().openapi({
			// 	description: "Application identifier value (not UUID, but the identifier field value like 'abcxy123')",
			// 	example: "abcxy123",
			// }),
		}),
		// body: {
		// 	content: {
		// 		"application/json": {
		// 			schema: z.record(z.string(), z.any()).openapi({
		// 				description: "Verification template to be used for creating the presentation",
		// 				example: {},
		// 			}),
		// 		},
		// 	},
		// },
	},
	responses: {
		201: {
			description: "Verification session created successfully",
			content: {
				"application/json": {
					schema: VerificationSessionResponseSchema,
				},
			},
		},
		400: {
			description: "Bad request - Invalid appIdentifierId or request parameters",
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
	description: "Endpoint to receive webhook notifications from CREDEBL presentation sessions",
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
