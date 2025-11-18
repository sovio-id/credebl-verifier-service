import prisma from "../prisma";

export class AppIdentifierRepository {
	async existsById(id: string): Promise<boolean> {
		const count = await prisma.appIdentifier.count({ where: { id } });
		return count > 0;
	}

	async getById(id: string) {
		return await prisma.appIdentifier.findUnique({ where: { id } });
	}

	async getByName(name: string) {
		return await prisma.appIdentifier.findUnique({ where: { name } });
	}

	async getByIdentifier(identifier: string) {
		return await prisma.appIdentifier.findUnique({ where: { identifier } });
	}

	async existsByIdentifier(identifier: string): Promise<boolean> {
		const count = await prisma.appIdentifier.count({ where: { identifier } });
		return count > 0;
	}

	async getAll() {
		return await prisma.appIdentifier.findMany({ orderBy: { createdAt: "desc" } });
	}
}

export const appIdentifierRepository = new AppIdentifierRepository();
