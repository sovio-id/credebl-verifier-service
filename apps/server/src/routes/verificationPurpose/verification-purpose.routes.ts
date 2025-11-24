import { createRoute, z } from "@hono/zod-openapi";
import { CreateVerificationPurposeSchema, ErrorSchema, IdParamSchema, UpdateVerificationPurposeSchema, VerificationIntentEnum, VerificationPurposeSchema } from "./schema";

// Route definitions
export const createVerificationPurposeRoute = createRoute({
	method: "post",
	path: "/api/verification-purposes",
	tags: ["Verification Purpose"],
	summary: "Create a new verification purpose",
	description: "Creates a new verification purpose with the specified intent and verification template",
	request: {
		body: {
			content: {
				"application/json": {
					schema: CreateVerificationPurposeSchema,
				},
			},
		},
	},
	responses: {
		201: {
			description: "Verification purpose created successfully",
			content: {
				"application/json": {
					schema: VerificationPurposeSchema,
				},
			},
		},
		400: {
			description: "Invalid request body",
			content: {
				"application/json": {
					schema: ErrorSchema,
				},
			},
		},
		409: {
			description: "Intent already exists",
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

export const getAllVerificationPurposesRoute = createRoute({
	method: "get",
	path: "/api/verification-purposes",
	tags: ["Verification Purpose"],
	summary: "Get all verification purposes",
	description: "Retrieves all verification purposes, optionally filtered by intent",
	request: {
		query: z.object({
			intent: VerificationIntentEnum.optional().openapi({
				description: "Filter by verification intent",
				example: "AGE_VERIFICATION",
			}),
		}),
	},
	responses: {
		200: {
			description: "List of verification purposes",
			content: {
				"application/json": {
					schema: z.array(VerificationPurposeSchema),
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

export const getVerificationPurposeByIdRoute = createRoute({
	method: "get",
	path: "/api/verification-purposes/{id}",
	tags: ["Verification Purpose"],
	summary: "Get verification purpose by ID",
	description: "Retrieves a specific verification purpose by its ID",
	request: {
		params: IdParamSchema,
	},
	responses: {
		200: {
			description: "Verification purpose found",
			content: {
				"application/json": {
					schema: VerificationPurposeSchema,
				},
			},
		},
		404: {
			description: "Verification purpose not found",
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

export const updateVerificationPurposeRoute = createRoute({
	method: "put",
	path: "/api/verification-purposes/{id}",
	tags: ["Verification Purpose"],
	summary: "Update verification purpose",
	description: "Updates an existing verification purpose by ID",
	request: {
		params: IdParamSchema,
		body: {
			content: {
				"application/json": {
					schema: UpdateVerificationPurposeSchema,
				},
			},
		},
	},
	responses: {
		200: {
			description: "Verification purpose updated successfully",
			content: {
				"application/json": {
					schema: VerificationPurposeSchema,
				},
			},
		},
		400: {
			description: "Invalid request body",
			content: {
				"application/json": {
					schema: ErrorSchema,
				},
			},
		},
		404: {
			description: "Verification purpose not found",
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

export const deleteVerificationPurposeRoute = createRoute({
	method: "delete",
	path: "/api/verification-purposes/{id}",
	tags: ["Verification Purpose"],
	summary: "Delete verification purpose",
	description: "Deletes a verification purpose by ID",
	request: {
		params: IdParamSchema,
	},
	responses: {
		200: {
			description: "Verification purpose deleted successfully",
			content: {
				"application/json": {
					schema: z.object({
						message: z.string(),
						deletedPurpose: VerificationPurposeSchema,
					}),
				},
			},
		},
		404: {
			description: "Verification purpose not found",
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
