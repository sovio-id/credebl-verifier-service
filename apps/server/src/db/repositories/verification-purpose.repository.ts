import type {
	CreateVerificationPurposeInput,
	UpdateVerificationPurposeInput,
	VerificationPurpose,
	VerificationPurposeFilter,
} from "../types";
import prisma from "../prisma";
import { Prisma } from "@prisma/client";

export class VerificationPurposeRepository {
	/**
	 * Create a new verification purpose
	 */
	async create(data: CreateVerificationPurposeInput): Promise<VerificationPurpose> {
		return await prisma.verificationPurpose.create({
			data,
		});
	}

	/**
	 * Get a verification purpose by ID
	 */
	async getById(id: string): Promise<VerificationPurpose | null> {
		return await prisma.verificationPurpose.findUnique({
			where: { id },
		});
	}

	/**
	 * Get all verification purposes with optional filtering
	 */
	async getAll(filter?: VerificationPurposeFilter): Promise<VerificationPurpose[]> {
		const where: Prisma.VerificationPurposeWhereInput = {};

		if (filter) {
			if (filter.id) where.id = filter.id;
			if (filter.intent) where.intent = filter.intent;
		}

		return await prisma.verificationPurpose.findMany({
			where,
		});
	}

	/**
	 * Get a single verification purpose by filter
	 */
	async getOne(filter: VerificationPurposeFilter): Promise<VerificationPurpose | null> {
		const where: Prisma.VerificationPurposeWhereInput = {};

		if (filter.id) where.id = filter.id;
		if (filter.intent) where.intent = filter.intent;

		return await prisma.verificationPurpose.findFirst({
			where,
		});
	}

	async getByIntent(intent: string): Promise<VerificationPurpose | null> {
		return await prisma.verificationPurpose.findFirst({
			where: { intent: intent as any },
		}) as any;
	}

	/**
	 * Update a verification purpose by ID
	 */
	async update(id: string, data: UpdateVerificationPurposeInput): Promise<VerificationPurpose> {
		return await prisma.verificationPurpose.update({
			where: { id },
			data,
		});
	}

	/**
	 * Delete a verification purpose
	 */
	async delete(id: string): Promise<VerificationPurpose> {
		return await prisma.verificationPurpose.delete({
			where: { id },
		});
	}

	/**
	 * Get count of verification purposes with optional filter
	 */
	async count(filter?: VerificationPurposeFilter): Promise<number> {
		const where: Prisma.VerificationPurposeWhereInput = {};

		if (filter) {
			if (filter.id) where.id = filter.id;
			if (filter.intent) where.intent = filter.intent;
		}

		return await prisma.verificationPurpose.count({ where });
	}

	/**
	 * Check if a verification purpose exists
	 */
	async exists(id: string): Promise<boolean> {
		const count = await prisma.verificationPurpose.count({
			where: { id },
		});
		return count > 0;
	}

	/**
	 * Get paginated verification purposes
	 */
	async getPaginated(
		page = 1,
		pageSize = 10,
		filter?: VerificationPurposeFilter,
	): Promise<{
		data: VerificationPurpose[];
		total: number;
		page: number;
		pageSize: number;
		totalPages: number;
	}> {
		const where: Prisma.VerificationPurposeWhereInput = {};

		if (filter) {
			if (filter.id) where.id = filter.id;
			if (filter.intent) where.intent = filter.intent;
		}

		const [data, total] = await Promise.all([
			prisma.verificationPurpose.findMany({
				where,
				skip: (page - 1) * pageSize,
				take: pageSize,
			}),
			prisma.verificationPurpose.count({ where }),
		]);

		return {
			data,
			total,
			page,
			pageSize,
			totalPages: Math.ceil(total / pageSize),
		};
	}

	/**
	 * Parse verificationTemplate to object
	 */
	parseVerificationTemplate<T = unknown>(purpose: VerificationPurpose): T {
		return purpose.verificationTemplate as T;
	}

	/**
	 * Create verification purpose with JSON verificationTemplate
	 */
	async createWithVerificationTemplate(
		intent: string,
		verificationTemplate: unknown,
	): Promise<VerificationPurpose> {
		return await this.create({
			intent: intent as any,
			verificationTemplate: verificationTemplate as any,
		});
	}

	/**
	 * Update verification purpose verificationTemplate
	 */
	async updateVerificationTemplate(id: string, verificationTemplate: unknown): Promise<VerificationPurpose> {
		return await this.update(id, {
			verificationTemplate: verificationTemplate as any,
		});
	}
}

// Export a singleton instance
export const verificationPurposeRepository = new VerificationPurposeRepository();
