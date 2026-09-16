import { drizzle } from "drizzle-orm/bun-sqlite";
import { Database } from "bun:sqlite";
import { sql } from "drizzle-orm";
import * as schema from "./schema";

const sqlite = new Database(process.env.DATABASE_URL || "./dev.db");

// Enable WAL mode for better concurrency
// sqlite.exec("PRAGMA journal_mode = WAL;");

const db = drizzle(sqlite, { schema });

export default db;

export async function connectDatabase() {
	try {
		// Test the connection by running a simple query
		db.run(sql`SELECT 1`);
		console.log("Database connected successfully");
	} catch (error) {
		console.error("Failed to connect to database:", error);
		throw error;
	}
}

export async function disconnectDatabase() {
	try {
		sqlite.close();
		console.log("Database disconnected successfully");
	} catch (error) {
		console.error("Failed to disconnect from database:", error);
		throw error;
	}
}

export { sqlite, db };
