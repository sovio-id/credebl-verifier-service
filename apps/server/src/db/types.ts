import { SessionState, VerificationIntent } from "@prisma/client";

// Re-export Prisma enums for use in the application
export { SessionState, VerificationIntent } from "@prisma/client";

// Type definitions for database models
export type VerificationSession = {
	id: string;
	threadId: string;
	state: SessionState;
	isAckReceived: boolean;
	ackTime: Date | null;
	isDeleted: boolean;
	createdAt: Date;
	updatedAt: Date;
	deletedAt: Date | null;
};

export type VerificationPurpose = {
	id: string;
	intent: VerificationIntent;
	proof: string;
};

// Input types for creating records
export type CreateVerificationSessionInput = Omit<
	VerificationSession,
	"id" | "createdAt" | "updatedAt" | "isAckReceived" | "ackTime" | "isDeleted" | "deletedAt"
> & {
	isAckReceived?: boolean;
	ackTime?: Date | null;
	isDeleted?: boolean;
	deletedAt?: Date | null;
};

export type CreateVerificationPurposeInput = Omit<VerificationPurpose, "id">;

// Update types
export type UpdateVerificationSessionInput = Partial<
	Omit<VerificationSession, "id" | "createdAt" | "updatedAt">
>;

export type UpdateVerificationPurposeInput = Partial<Omit<VerificationPurpose, "id">>;

// Filter types
export type VerificationSessionFilter = {
	id?: string;
	threadId?: string;
	state?: SessionState;
	isAckReceived?: boolean;
	isDeleted?: boolean;
};

export type VerificationPurposeFilter = {
	id?: string;
	intent?: VerificationIntent;
};
