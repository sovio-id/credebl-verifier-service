import { and, count, desc, eq } from "drizzle-orm";
import db from "../drizzle";
import { verificationSessions } from "../schema";
import type {
	CreateVerificationSessionInput,
	UpdateVerificationSessionInput,
	VerificationSession,
	VerificationSessionFilter,
} from "../types";

export class VerificationSessionRepository {
	/**
	 * Create a new verification session
	 */
	async create(
		data: CreateVerificationSessionInput,
	): Promise<VerificationSession> {
		const [result] = await db
			.insert(verificationSessions)
			.values(data)
			.returning();
		return result;
	}

	/**
	 * Get a verification session by ID
	 */
	async getById(id: string): Promise<VerificationSession | null> {
		const result = await db
			.select()
			.from(verificationSessions)
			.where(eq(verificationSessions.id, id))
			.limit(1);
		return result[0] || null;
	}

	/**
	 * Get all verification sessions with optional filtering
	 */
	async getAll(
		filter?: VerificationSessionFilter,
	): Promise<VerificationSession[]> {
		const conditions = this.buildWhereConditions(filter);

		if (conditions.length === 0) {
			return await db
				.select()
				.from(verificationSessions)
				.orderBy(desc(verificationSessions.createdAt));
		}

		return await db
			.select()
			.from(verificationSessions)
			.where(and(...conditions))
			.orderBy(desc(verificationSessions.createdAt));
	}

	/**
	 * Get a single verification session by filter
	 */
	async getOne(
		filter: VerificationSessionFilter,
	): Promise<VerificationSession | null> {
		const conditions = this.buildWhereConditions(filter);

		if (conditions.length === 0) {
			const result = await db.select().from(verificationSessions).limit(1);
			return result[0] || null;
		}

		const result = await db
			.select()
			.from(verificationSessions)
			.where(and(...conditions))
			.limit(1);
		return result[0] || null;
	}

	/**
	 * Get a verification session by threadId (returns single record due to unique constraint)
	 */
	async getByThreadId(threadId: string): Promise<VerificationSession | null> {
		const result = await db
			.select()
			.from(verificationSessions)
			.where(eq(verificationSessions.threadId, threadId))
			.limit(1);
		return result[0] || null;
	}

	/**
	 * Get verification sessions by state
	 */
	async getByState(state: string): Promise<VerificationSession[]> {
		return await db
			.select()
			.from(verificationSessions)
			.where(eq(verificationSessions.state, state))
			.orderBy(desc(verificationSessions.createdAt));
	}

	/**
	 * Update a verification session by ID
	 */
	async update(
		id: string,
		data: UpdateVerificationSessionInput,
	): Promise<VerificationSession> {
		const [result] = await db
			.update(verificationSessions)
			.set({ ...data, updatedAt: new Date() })
			.where(eq(verificationSessions.id, id))
			.returning();
		return result;
	}

	/**
	 * Soft delete a verification session (sets isDeleted to true)
	 */
	async softDelete(id: string): Promise<VerificationSession> {
		const [result] = await db
			.update(verificationSessions)
			.set({
				isDeleted: true,
				deletedAt: new Date(),
				updatedAt: new Date(),
			})
			.where(eq(verificationSessions.id, id))
			.returning();
		return result;
	}

	/**
	 * Hard delete a verification session (permanently removes from database)
	 */
	async delete(id: string): Promise<VerificationSession> {
		const [result] = await db
			.delete(verificationSessions)
			.where(eq(verificationSessions.id, id))
			.returning();
		return result;
	}

	/**
	 * Get count of verification sessions with optional filter
	 */
	async count(filter?: VerificationSessionFilter): Promise<number> {
		const conditions = this.buildWhereConditions(filter);

		if (conditions.length === 0) {
			const result = await db
				.select({ count: count() })
				.from(verificationSessions);
			return result[0].count;
		}

		const result = await db
			.select({ count: count() })
			.from(verificationSessions)
			.where(and(...conditions));
		return result[0].count;
	}

	/**
	 * Check if a verification session exists
	 */
	async exists(id: string): Promise<boolean> {
		const result = await db
			.select({ count: count() })
			.from(verificationSessions)
			.where(eq(verificationSessions.id, id));
		return result[0].count > 0;
	}

	/**
	 * Acknowledge a verification session
	 */
	async acknowledge(id: string): Promise<VerificationSession> {
		const [result] = await db
			.update(verificationSessions)
			.set({
				isAckReceived: true,
				ackTime: new Date(),
				updatedAt: new Date(),
			})
			.where(eq(verificationSessions.id, id))
			.returning();
		return result;
	}

	/**
	 * Update session state
	 */
	async updateState(id: string, state: string): Promise<VerificationSession> {
		const [result] = await db
			.update(verificationSessions)
			.set({ state, updatedAt: new Date() })
			.where(eq(verificationSessions.id, id))
			.returning();
		return result;
	}

	/**
	 * Update a verification session by threadId
	 */
	async updateByThreadId(
		threadId: string,
		data: UpdateVerificationSessionInput,
	): Promise<VerificationSession> {
		const session = await this.getByThreadId(threadId);

		if (!session) {
			throw new Error(
				`Verification session with threadId ${threadId} not found`,
			);
		}

		return await this.update(session.id, data);
	}

	/**
	 * Create or update verification session by threadId
	 */
	async upsertByThreadId(
		threadId: string,
		createData: CreateVerificationSessionInput,
		updateData: UpdateVerificationSessionInput,
	): Promise<VerificationSession> {
		const existing = await this.getByThreadId(threadId);

		if (existing) {
			return await this.update(existing.id, updateData);
		}

		return await this.create(createData);
	}

	/**
	 * Check if a verification session exists by threadId
	 */
	async existsByThreadId(threadId: string): Promise<boolean> {
		const result = await db
			.select({ count: count() })
			.from(verificationSessions)
			.where(eq(verificationSessions.threadId, threadId));
		return result[0].count > 0;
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
		const conditions = this.buildWhereConditions(filter);
		const offset = (page - 1) * pageSize;

		let data: VerificationSession[];
		let totalResult: { count: number }[];

		if (conditions.length === 0) {
			[data, totalResult] = await Promise.all([
				db
					.select()
					.from(verificationSessions)
					.orderBy(desc(verificationSessions.createdAt))
					.limit(pageSize)
					.offset(offset),
				db.select({ count: count() }).from(verificationSessions),
			]);
		} else {
			[data, totalResult] = await Promise.all([
				db
					.select()
					.from(verificationSessions)
					.where(and(...conditions))
					.orderBy(desc(verificationSessions.createdAt))
					.limit(pageSize)
					.offset(offset),
				db
					.select({ count: count() })
					.from(verificationSessions)
					.where(and(...conditions)),
			]);
		}

		const total = totalResult[0].count;

		return {
			data,
			total,
			page,
			pageSize,
			totalPages: Math.ceil(total / pageSize),
		};
	}

	/**
	 * Build where conditions from filter
	 */
	private buildWhereConditions(filter?: VerificationSessionFilter) {
		const conditions = [];

		if (filter) {
			if (filter.id) conditions.push(eq(verificationSessions.id, filter.id));
			if (filter.threadId)
				conditions.push(eq(verificationSessions.threadId, filter.threadId));
			if (filter.state)
				conditions.push(eq(verificationSessions.state, filter.state));
			if (filter.isAckReceived !== undefined)
				conditions.push(
					eq(verificationSessions.isAckReceived, filter.isAckReceived),
				);
			if (filter.isDeleted !== undefined)
				conditions.push(eq(verificationSessions.isDeleted, filter.isDeleted));
		}

		return conditions;
	}
}

// Export a singleton instance
export const verificationSessionRepository =
	new VerificationSessionRepository();
