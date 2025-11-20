import type {
	CreateVerificationSessionInput,
	UpdateVerificationSessionInput,
	VerificationSession,
	VerificationSessionFilter,
} from "../types";
import prisma from "../prisma";
import { Prisma } from "@prisma/client";

export class VerificationSessionRepository {
	/**
	 * Create a new verification session
	 */
	async create(data: CreateVerificationSessionInput): Promise<VerificationSession> {
		return await prisma.verificationSession.create({
			data,
		});
	}

	/**
	 * Get a verification session by ID
	 */
	async getById(id: string): Promise<VerificationSession | null> {
		return await prisma.verificationSession.findUnique({
			where: { id },
		});
	}

	/**
	 * Get all verification sessions with optional filtering
	 */
	async getAll(filter?: VerificationSessionFilter): Promise<VerificationSession[]> {
		const where: Prisma.VerificationSessionWhereInput = {};

		if (filter) {
			if (filter.id) where.id = filter.id;
			if (filter.threadId) where.threadId = filter.threadId;
			if (filter.state) where.state = filter.state;
			if (filter.isAckReceived !== undefined) where.isAckReceived = filter.isAckReceived;
			if (filter.isDeleted !== undefined) where.isDeleted = filter.isDeleted;
		}

		return await prisma.verificationSession.findMany({
			where,
			orderBy: { createdAt: "desc" },
		});
	}

	/**
	 * Get a single verification session by filter
	 */
	async getOne(filter: VerificationSessionFilter): Promise<VerificationSession | null> {
		const where: Prisma.VerificationSessionWhereInput = {};

		if (filter.id) where.id = filter.id;
		if (filter.threadId) where.threadId = filter.threadId;
		if (filter.state) where.state = filter.state;
		if (filter.isAckReceived !== undefined) where.isAckReceived = filter.isAckReceived;
		if (filter.isDeleted !== undefined) where.isDeleted = filter.isDeleted;

		return await prisma.verificationSession.findFirst({
			where,
		});
	}

	/**
	 * Get a verification session by threadId (returns single record due to unique constraint)
	 */
	async getByThreadId(threadId: string): Promise<VerificationSession | null> {
		return await prisma.verificationSession.findFirst({
			where: { threadId },
		});
	}

	/**
	 * Get verification sessions by state
	 */
	async getByState(state: SessionState): Promise<VerificationSession[]> {
		return await prisma.verificationSession.findMany({
			where: { state },
			orderBy: { createdAt: "desc" },
		});
	}

	/**
	 * Update a verification session by ID
	 */
	async update(id: string, data: UpdateVerificationSessionInput): Promise<VerificationSession> {
		return await prisma.verificationSession.update({
			where: { id },
			data,
		});
	}

	/**
	 * Soft delete a verification session (sets isDeleted to true)
	 */
	async softDelete(id: string): Promise<VerificationSession> {
		return await prisma.verificationSession.update({
			where: { id },
			data: {
				isDeleted: true,
				deletedAt: new Date(),
			},
		});
	}

	/**
	 * Hard delete a verification session (permanently removes from database)
	 */
	async delete(id: string): Promise<VerificationSession> {
		return await prisma.verificationSession.delete({
			where: { id },
		});
	}

	/**
	 * Get count of verification sessions with optional filter
	 */
	async count(filter?: VerificationSessionFilter): Promise<number> {
		const where: Prisma.VerificationSessionWhereInput = {};

		if (filter) {
			if (filter.id) where.id = filter.id;
			if (filter.threadId) where.threadId = filter.threadId;
			if (filter.state) where.state = filter.state;
			if (filter.isAckReceived !== undefined) where.isAckReceived = filter.isAckReceived;
			if (filter.isDeleted !== undefined) where.isDeleted = filter.isDeleted;
		}

		return await prisma.verificationSession.count({ where });
	}

	/**
	 * Check if a verification session exists
	 */
	async exists(id: string): Promise<boolean> {
		const count = await prisma.verificationSession.count({
			where: { id },
		});
		return count > 0;
	}

	/**
	 * Acknowledge a verification session
	 */
	async acknowledge(id: string): Promise<VerificationSession> {
		return await prisma.verificationSession.update({
			where: { id },
			data: {
				isAckReceived: true,
				ackTime: new Date(),
			},
		});
	}

	/**
	 * Update session state
	 */
	async updateState(id: string, state: any): Promise<VerificationSession> {
		return await prisma.verificationSession.update({
			where: { id },
			data: { state },
		});
	}

	/**
	 * Update a verification session by threadId
	 */
	async updateByThreadId(
		threadId: string,
		data: UpdateVerificationSessionInput
	): Promise<VerificationSession> {
		const session = await prisma.verificationSession.findFirst({
			where: { threadId },
		});

		if (!session) {
			throw new Error(`Verification session with threadId ${threadId} not found`);
		}

		return await prisma.verificationSession.update({
			where: { id: session.id },
			data,
		});
	}

	/**
	 * Create or update verification session by threadId
	 */
	async upsertByThreadId(
		threadId: string,
		createData: CreateVerificationSessionInput,
		updateData: UpdateVerificationSessionInput
	): Promise<VerificationSession> {
		const existing = await prisma.verificationSession.findFirst({
			where: { threadId },
		});

		if (existing) {
			return await prisma.verificationSession.update({
				where: { id: existing.id },
				data: updateData,
			});
		}

		return await prisma.verificationSession.create({
			data: createData,
		});
	}

	/**
	 * Check if a verification session exists by threadId
	 */
	async existsByThreadId(threadId: string): Promise<boolean> {
		const count = await prisma.verificationSession.count({
			where: { threadId },
		});
		return count > 0;
	}

	/**
	 * Get paginated verification sessions
	 */
	async getPaginated(
		page = 1,
		pageSize = 10,
		filter?: VerificationSessionFilter,
	): Promise<{
		data: VerificationSession[];
		total: number;
		page: number;
		pageSize: number;
		totalPages: number;
	}> {
		const where: Prisma.VerificationSessionWhereInput = {};

		if (filter) {
			if (filter.id) where.id = filter.id;
			if (filter.threadId) where.threadId = filter.threadId;
			if (filter.state) where.state = filter.state;
			if (filter.isAckReceived !== undefined) where.isAckReceived = filter.isAckReceived;
			if (filter.isDeleted !== undefined) where.isDeleted = filter.isDeleted;
		}

		const [data, total] = await Promise.all([
			prisma.verificationSession.findMany({
				where,
				skip: (page - 1) * pageSize,
				take: pageSize,
				orderBy: { createdAt: "desc" },
			}),
			prisma.verificationSession.count({ where }),
		]);

		return {
			data,
			total,
			page,
			pageSize,
			totalPages: Math.ceil(total / pageSize),
		};
	}
}

// Export a singleton instance
export const verificationSessionRepository = new VerificationSessionRepository();
