import { count, desc, eq } from "drizzle-orm";
import db from "../drizzle";
import { appIdentifiers } from "../schema";
import type { AppIdentifier } from "../types";

export class AppIdentifierRepository {
	async existsById(id: string): Promise<boolean> {
		const result = await db
			.select({ count: count() })
			.from(appIdentifiers)
			.where(eq(appIdentifiers.id, id));
		return result[0].count > 0;
	}

	async getById(id: string): Promise<AppIdentifier | null> {
		const result = await db
			.select()
			.from(appIdentifiers)
			.where(eq(appIdentifiers.id, id))
			.limit(1);
		return result[0] || null;
	}

	async getByName(name: string): Promise<AppIdentifier | null> {
		const result = await db
			.select()
			.from(appIdentifiers)
			.where(eq(appIdentifiers.name, name))
			.limit(1);
		return result[0] || null;
	}

	async getByIdentifier(identifier: string): Promise<AppIdentifier | null> {
		const result = await db
			.select()
			.from(appIdentifiers)
			.where(eq(appIdentifiers.identifier, identifier))
			.limit(1);
		return result[0] || null;
	}

	async existsByIdentifier(identifier: string): Promise<boolean> {
		const result = await db
			.select({ count: count() })
			.from(appIdentifiers)
			.where(eq(appIdentifiers.identifier, identifier));
		return result[0].count > 0;
	}

	async getAll(): Promise<AppIdentifier[]> {
		return await db
			.select()
			.from(appIdentifiers)
			.orderBy(desc(appIdentifiers.createdAt));
	}
}

export const appIdentifierRepository = new AppIdentifierRepository();
