import { z } from "@hono/zod-openapi";

export const VerificationIntentEnum = z.enum([
	"AGE_VERIFICATION",
	"IDENTITY_VERIFICATION",
	"ADDRESS_VERIFICATION",
	"CREDENTIAL_VERIFICATION",
	"WEB_CHECKING"
]);

export const VerificationPurposeSchema = z.object({
	id: z.string().uuid(),
	intent: VerificationIntentEnum,
	proof: z.any().describe("JSON proof data"),
});

export const CreateVerificationPurposeSchema = z.object({
	intent: VerificationIntentEnum,
	proof: z.any().describe("JSON proof data"),
});

export const UpdateVerificationPurposeSchema = z.object({
	intent: VerificationIntentEnum.optional(),
	proof: z.any().optional().describe("JSON proof data"),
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
})