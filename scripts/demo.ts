/**
 * One-command local demo:
 *   npm run demo
 *
 * Starts a small Postgres database that lives in the .demo-db folder (PGlite,
 * no install needed), creates the tables, adds the demo restaurants and their
 * starter menu, then runs the app on http://localhost:3000 against it.
 *
 * Data stays in .demo-db between runs. Start over with:  npm run demo:reset
 *
 * Optional env: DEMO_PORT (app, default 3000), DEMO_DB_PORT (database,
 * default 54329). A DATABASE_URL in .env.local is ignored here on purpose, so
 * the demo can never touch a real database.
 */
import { spawn } from "node:child_process";
import { existsSync, rmSync } from "node:fs";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";

const root = path.resolve(__dirname, "..");
const dataDir = path.join(root, ".demo-db");
const appPort = process.env.DEMO_PORT || "3000";
const dbPort = Number(process.env.DEMO_DB_PORT || 54329);

async function main() {
  if (process.argv.includes("--reset")) {
    rmSync(dataDir, { recursive: true, force: true });
    console.log("Removed .demo-db. Run `npm run demo` to start fresh.");
    return;
  }

  const fresh = !existsSync(dataDir);
  console.log(fresh ? "Creating demo database in .demo-db …" : "Opening demo database in .demo-db …");
  const pg = await PGlite.create(dataDir);

  await migrate(drizzle(pg), {
    migrationsFolder: path.join(root, "server/db/migrations"),
  });
  console.log("Tables are up to date.");

  const server = new PGLiteSocketServer({
    db: pg,
    host: "127.0.0.1",
    port: dbPort,
    maxConnections: 5,
  });
  try {
    await server.start();
  } catch (e) {
    if ((e as { code?: string }).code === "EADDRINUSE") {
      console.error(
        `\nPort ${dbPort} is busy. Another demo is probably still running: stop it` +
          ` (Ctrl+C in its terminal), or pick another port with DEMO_DB_PORT=54330 npm run demo.`,
      );
      await pg.close();
      process.exit(1);
    }
    throw e;
  }
  const databaseUrl = `postgres://postgres:postgres@127.0.0.1:${dbPort}/postgres?sslmode=disable`;

  const env: NodeJS.ProcessEnv = {
    ...process.env,
    DATABASE_URL: databaseUrl,
    DIRECT_URL: databaseUrl,
    // PGlite runs one query at a time; several pooled connections at once
    // mix up their prepared statements, so the app uses a single connection.
    DATABASE_POOL_MAX: "1",
    // Staff screens need a venue token; use a fixed one for the demo.
    NEXT_PUBLIC_QR_ORDER_RELAY_TOKEN:
      process.env.NEXT_PUBLIC_QR_ORDER_RELAY_TOKEN || "ventra-food-local-demo-token",
  };

  await run(process.execPath, [path.join(root, "node_modules/tsx/dist/cli.mjs"), "scripts/db-seed.ts"], env);

  console.log(`\nVentra Food demo: http://localhost:${appPort}\n`);
  const next = spawn(
    process.execPath,
    [path.join(root, "node_modules/next/dist/bin/next"), "dev", "-p", appPort],
    { cwd: root, env, stdio: "inherit" },
  );

  let stopping = false;
  const stop = async () => {
    if (stopping) return;
    stopping = true;
    next.kill("SIGINT");
    await server.stop().catch(() => {});
    await pg.close().catch(() => {});
    process.exit(0);
  };
  process.on("SIGINT", stop);
  process.on("SIGTERM", stop);
  process.on("SIGHUP", stop);
  next.on("exit", stop);
}

function run(cmd: string, args: string[], env: NodeJS.ProcessEnv) {
  return new Promise<void>((resolve, reject) => {
    const child = spawn(cmd, args, { cwd: root, env, stdio: "inherit" });
    child.on("exit", (code) =>
      code === 0 ? resolve() : reject(new Error(`${args.join(" ")} exited with ${code}`)),
    );
  });
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
