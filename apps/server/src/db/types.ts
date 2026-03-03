import type {
	AppIdentifier,
	NewAppIdentifier,
	NewVerificationSession,
	VerificationIntent,
	VerificationSession,
} from "./schema";

// Re-export types from schema
export type { VerificationIntent, VerificationSession, AppIdentifier };

// Input types for creating records
export type CreateVerificationSessionInput = Omit<
	NewVerificationSession,
	"id" | "createdAt" | "updatedAt"
> & {
	id?: string;
	createdAt?: Date;
	updatedAt?: Date;
};

export type CreateAppIdentifierInput = Omit<
	NewAppIdentifier,
	"id" | "createdAt" | "updatedAt"
> & {
	id?: string;
	createdAt?: Date;
	updatedAt?: Date;
};

// Update types
export type UpdateVerificationSessionInput = Partial<
	Omit<VerificationSession, "id" | "createdAt" | "updatedAt">
>;

export type UpdateAppIdentifierInput = Partial<
	Omit<AppIdentifier, "id" | "createdAt" | "updatedAt">
>;

// Filter types
export type VerificationSessionFilter = {
	id?: string;
	threadId?: string;
	state?: string;
	isAckReceived?: boolean;
	isDeleted?: boolean;
};

export type AppIdentifierFilter = {
	id?: string;
	name?: string;
	identifier?: string;
};
