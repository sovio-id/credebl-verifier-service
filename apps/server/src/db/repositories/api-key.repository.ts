import { eq } from "drizzle-orm";
import { db } from "../drizzle";
import { type ApiKey, apiKeys, type NewApiKey } from "../schema";

export const apiKeyRepository = {
	async create(
		data: Omit<NewApiKey, "id" | "createdAt" | "updatedAt">,
	): Promise<ApiKey> {
		const [created] = await db.insert(apiKeys).values(data).returning();
		if (!created) throw new Error("Failed to create API key");
		return created;
	},

	async findById(id: string): Promise<ApiKey | undefined> {
		const [key] = await db
			.select()
			.from(apiKeys)
			.where(eq(apiKeys.id, id))
			.limit(1);
		return key;
	},

	async findByName(name: string): Promise<ApiKey | undefined> {
		const [key] = await db
			.select()
			.from(apiKeys)
			.where(eq(apiKeys.name, name))
			.limit(1);
		return key;
	},

	async findByKeyHash(keyHash: string): Promise<ApiKey | undefined> {
		const [key] = await db
			.select()
			.from(apiKeys)
			.where(eq(apiKeys.keyHash, keyHash))
			.limit(1);
		return key;
	},

	async validateKey(keyHash: string): Promise<ApiKey | null> {
		const key = await this.findByKeyHash(keyHash);
		if (!key) return null;
		if (!key.isActive) return null;
		if (key.expiresAt && new Date(key.expiresAt) < new Date()) return null;
		return key;
	},

	async updateLastUsed(id: string): Promise<void> {
		await db
			.update(apiKeys)
			.set({ lastUsedAt: new Date() })
			.where(eq(apiKeys.id, id));
	},

	async deactivate(id: string): Promise<void> {
		await db.update(apiKeys).set({ isActive: false }).where(eq(apiKeys.id, id));
	},

	async list(): Promise<ApiKey[]> {
		return db.select().from(apiKeys);
	},
};
