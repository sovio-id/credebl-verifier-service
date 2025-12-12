import { VerificationIntent } from "@prisma/client";

// Re-export Prisma enums for use in the application
export { VerificationIntent } from "@prisma/client";

// Type definitions for database models
export type VerificationSession = {
	id: string;
	threadId: string;
	state: string;
	isAckReceived: boolean;
	ackTime: Date | null;
	isDeleted: boolean;
	isResponseFetched: boolean;
	responseFetchedAt: Date | null;
	createdAt: Date;
	updatedAt: Date;
	deletedAt: Date | null;
};

// Input types for creating records
export type CreateVerificationSessionInput = Omit<
	VerificationSession,
	"id" | "createdAt" | "updatedAt" | "isAckReceived" | "ackTime" | "isDeleted" | "deletedAt" | "isResponseFetched" | "responseFetchedAt"
> & {
	isAckReceived?: boolean;
	ackTime?: Date | null;
	isDeleted?: boolean;
	deletedAt?: Date | null;
	isResponseFetched?: boolean;
	responseFetchedAt?: Date | null;
};

// Update types
export type UpdateVerificationSessionInput = Partial<
	Omit<VerificationSession, "id" | "createdAt" | "updatedAt">
>;

// Filter types
export type VerificationSessionFilter = {
	id?: string;
	threadId?: string;
	state?: string;
	isAckReceived?: boolean;
	isDeleted?: boolean;
};
