import { defineConfig } from "drizzle-kit";
import * as dotenv from "dotenv";

dotenv.config({ path: ".env.local" });

/**
 * drizzle-kit needs a DIRECT Postgres connection (port 5432), not a
 * transaction-mode pooler. Set DIRECT_URL for migrations; the app uses
 * DATABASE_URL at runtime (server/db/index.ts).
 */
const migrationUrl = process.env.DIRECT_URL || process.env.DATABASE_URL!;

export default defineConfig({
  schema: "./server/db/schema/index.ts",
  out: "./server/db/migrations",
  dialect: "postgresql",
  dbCredentials: { url: migrationUrl },
  verbose: true,
  strict: true,
});
