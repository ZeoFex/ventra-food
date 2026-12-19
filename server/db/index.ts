/**
 * Drizzle ORM database client (same setup as VentraPOS server/db/index.ts).
 *
 * The database is optional while ventra-food moves off browser storage:
 * with no DATABASE_URL, `getDb()` returns null and the app keeps working
 * from each browser's local storage, as before.
 */
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

function makeDb(url: string) {
  const isDev = process.env.NODE_ENV === "development";
  // DATABASE_POOL_MAX lets `npm run demo` use one connection (its built-in
  // database cannot serve several connections at the same moment).
  const poolMax = Number(process.env.DATABASE_POOL_MAX) || (isDev ? 10 : 3);
  const client = postgres(url, {
    max: poolMax,
    idle_timeout: 20,
    connect_timeout: 10,
  });
  return drizzle(client, { schema });
}

export type Database = ReturnType<typeof makeDb>;

const globalForDb = globalThis as unknown as { __ventraFoodDb?: Database };

export function isDatabaseConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL?.trim());
}

export function getDb(): Database | null {
  const url = process.env.DATABASE_URL?.trim();
  if (!url) return null;
  if (!globalForDb.__ventraFoodDb) {
    globalForDb.__ventraFoodDb = makeDb(url);
  }
  return globalForDb.__ventraFoodDb;
}
