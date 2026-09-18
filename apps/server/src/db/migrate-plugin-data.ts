import db from "./drizzle";
import { verificationSessions } from "./schema";
import { eq, and } from "drizzle-orm";

export async function migratePluginData(): Promise<void> {
	console.log("[Migration] Starting plugin data migration...");

	const sessions = await db
		.select()
		.from(verificationSessions)
		.where(
			and(
				eq(verificationSessions.boardingPassString, ""),
				eq(verificationSessions.isDeleted, false),
			),
		)
		.limit(100);

	let migrated = 0;
	for (const session of sessions) {
		const oldBp = session.boardingPassString;
		if (oldBp && oldBp.length > 0) {
			const existingPluginData = session.pluginData
				? JSON.parse(session.pluginData)
				: {};

			const newPluginData = {
				...existingPluginData,
				boardingPass: {
					barcode_string: oldBp,
				},
			};

			await db
				.update(verificationSessions)
				.set({ pluginData: JSON.stringify(newPluginData) })
				.where(eq(verificationSessions.id, session.id));

			migrated++;
		}
	}

	console.log(`[Migration] Migrated ${migrated} sessions`);
}

if (import.meta.main) {
	migratePluginData()
		.then(() => process.exit(0))
		.catch((err) => {
			console.error("[Migration] Failed:", err);
			process.exit(1);
		});
}
