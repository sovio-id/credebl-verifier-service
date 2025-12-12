import { z } from "@hono/zod-openapi";

export const VerificationIntentEnum = z.enum([
	"AGE_VERIFICATION",
	"IDENTITY_VERIFICATION",
	"WEB_CHECKING",
]);

export const VerificationSessionResponseSchema = z.object({
	id: z.string(),
	intent: z.string(),
	proof: z.record(z.string(), z.any()).describe("Presentation data from CREDEBL"),
});

export const ErrorSchema = z.object({
	error: z.string(),
	message: z.string().optional(),
});

export const IdParamSchema = z.object({
	id: z.string().uuid().openapi({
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
		presentationDetails: {}
	}
});

export const WebhookResponseSchema = z.object({
	success: z.boolean(),
	message: z.string(),
});