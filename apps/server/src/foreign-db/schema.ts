import { pgTable, uuid, text, timestamp, jsonb } from "drizzle-orm/pg-core";

export const biometricData = pgTable("biometric_data", {
  id: uuid("id").defaultRandom().primaryKey(),
  boardingString: text("boarding_string").notNull(),
  faceB64: text("faceB64").notNull(),
  rawData: jsonb("rawData").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});