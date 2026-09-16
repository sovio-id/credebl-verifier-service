import { sqliteTable, text, integer, index } from "drizzle-orm/sqlite-core";
import { sql } from "drizzle-orm";

// Verification Intent Enum values
export const verificationIntentValues = [
	"AGE_VERIFICATION",
	"IDENTITY_VERIFICATION",
	"ADDRESS_VERIFICATION",
	"CREDENTIAL_VERIFICATION",
	"WEB_CHECKING",
] as const;

export type VerificationIntent = (typeof verificationIntentValues)[number];

// Verification Session Table
export const verificationSessions = sqliteTable(
	"verification_sessions",
	{
		id: text("id")
			.primaryKey()
			.$defaultFn(() => crypto.randomUUID()),
		threadId: text("thread_id").notNull().unique(),
		state: text("state").notNull().default(""),
		isAckReceived: integer("is_ack_received", { mode: "boolean" }).notNull().default(false),
		ackTime: integer("ack_time", { mode: "timestamp" }),
		isDeleted: integer("is_deleted", { mode: "boolean" }).notNull().default(false),
		isResponseFetched: integer("is_response_fetched", { mode: "boolean" }).notNull().default(false),
		responseFetchedAt: integer("response_fetched_at", { mode: "timestamp" }),
		createdAt: integer("created_at", { mode: "timestamp" })
			.notNull()
			.$defaultFn(() => new Date()),
		updatedAt: integer("updated_at", { mode: "timestamp" })
			.notNull()
			.$defaultFn(() => new Date())
			.$onUpdateFn(() => new Date()),
		deletedAt: integer("deleted_at", { mode: "timestamp" }),
	},
	(table) => ({
		stateIdx: index("verification_sessions_state_idx").on(table.state),
		isDeletedIdx: index("verification_sessions_is_deleted_idx").on(table.isDeleted),
	})
);

// App Identifier Table
export const appIdentifiers = sqliteTable(
	"app_identifiers",
	{
		id: text("id")
			.primaryKey()
			.$defaultFn(() => crypto.randomUUID()),
		name: text("name").notNull().unique(),
		identifier: text("identifier").notNull().unique(),
		createdAt: integer("created_at", { mode: "timestamp" })
			.notNull()
			.$defaultFn(() => new Date()),
		updatedAt: integer("updated_at", { mode: "timestamp" })
			.notNull()
			.$defaultFn(() => new Date())
			.$onUpdateFn(() => new Date()),
	},
	(table) => ({
		nameIdx: index("app_identifiers_name_idx").on(table.name),
		identifierIdx: index("app_identifiers_identifier_idx").on(table.identifier),
	})
);

// Type exports for use in repositories
export type VerificationSession = typeof verificationSessions.$inferSelect;
export type NewVerificationSession = typeof verificationSessions.$inferInsert;

export type AppIdentifier = typeof appIdentifiers.$inferSelect;
export type NewAppIdentifier = typeof appIdentifiers.$inferInsert;
