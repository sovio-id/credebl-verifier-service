import { z } from "@hono/zod-openapi";

export const ResponseModeEnum = z.enum([
	"direct_post",
	"direct_post.jwt",
	"dc_api",
	"dc_api.jwt",
]);

export const RequestSignerMethodEnum = z.enum([
	"DID",
	"X509_P256",
	"X509_ED25519",
]);

export const VerificationSessionResponseSchema = z.object({
	id: z.string(),
	intent: z.string(),
	proof: z
		.record(z.string(), z.any())
		.describe("Presentation data from CREDEBL"),
});

export const CreateVerificationSessionResponseSchema = z.object({
	sessionId: z.string(),
	requestType: z.string(),
	openid4vp: z.record(z.string(), z.any()).nullable(),
	consent: z.record(z.string(), z.any()),
	verifierUrl: z.string().optional(),
});

export const ErrorSchema = z.object({
	error: z.string(),
	message: z.string().optional(),
});

export const IdParamSchema = z.object({
	id: z
		.string()
		.uuid()
		.openapi({
			param: {
				name: "id",
				in: "path",
			},
			example: "123e4567-e89b-12d3-a456-426614174000",
		}),
});

export const WebhookPayloadSchema = z.any().openapi({
	description: "Webhook payload from CREDEBL - accepts any structure",
	example: {
		threadId: "abc123-thread-id",
		state: "done",
		presentationDetails: {},
	},
});

export const WebhookResponseSchema = z.object({
	success: z.boolean(),
	message: z.string(),
});

export const NotificationEventType = z.enum([
	"DATA_DELIVERED",
	"DATA_PURGED",
	"CONSENT_REVOKED",
]);

export const PresentationDetailsSchema = z.record(z.string(), z.any()).openapi({
	description: "Presentation details from CREDEBL",
});

export const GetSessionStateResponseSchema = z.object({
	sessionId: z.string(),
	state: z.string(),
	presentationDetails: PresentationDetailsSchema.optional(),
});
