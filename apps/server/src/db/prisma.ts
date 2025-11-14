import { PrismaClient } from "@prisma/client";

const prismaClientSingleton = () => {
	return new PrismaClient({
		log: process.env.NODE_ENV === "development" ? ["query", "error", "warn"] : ["error"],
	});
};

declare global {
	// biome-ignore lint: global prisma client
	var prismaGlobal: undefined | ReturnType<typeof prismaClientSingleton>;
}

const prisma = globalThis.prismaGlobal ?? prismaClientSingleton();

export default prisma;

if (process.env.NODE_ENV !== "production") globalThis.prismaGlobal = prisma;

export async function connectDatabase() {
	try {
		await prisma.$connect();
		console.log("Database connected successfully");
	} catch (error) {
		console.error("Failed to connect to database:", error);
		throw error;
	}
}

export async function disconnectDatabase() {
	try {
		await prisma.$disconnect();
		console.log("Database disconnected successfully");
	} catch (error) {
		console.error("Failed to disconnect from database:", error);
		throw error;
	}
}
