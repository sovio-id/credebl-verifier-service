import { drizzle } from "drizzle-orm/node-postgres";
import { pgPool } from "./client";
import * as schema from "./schema";

export const pgDb = drizzle(pgPool, {
  schema,
  logger: true,
});