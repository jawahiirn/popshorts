// Restores a backup file.
//   pnpm --filter @popshorts/db restore <file> --check   loads it into a throwaway in-memory Postgres
//   pnpm --filter @popshorts/db restore <file>           loads it into RESTORE_DATABASE_URL, which must be empty
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { load } from "../src/backup.mjs";

const [file, flag] = process.argv.slice(2);
if (!file) {
  console.error("Say which backup file to restore.");
  process.exit(1);
}
const data = JSON.parse(readFileSync(file, "utf8"));
const migrationsFolder = fileURLToPath(new URL("../drizzle", import.meta.url));
let client, db, migrate;
if (flag === "--check") {
  const { PGlite } = await import("@electric-sql/pglite");
  client = new PGlite();
  db = (await import("drizzle-orm/pglite")).drizzle(client);
  migrate = (await import("drizzle-orm/pglite/migrator")).migrate;
} else {
  // A separate variable on purpose, so the live database is never the target by accident.
  if (!process.env.RESTORE_DATABASE_URL) {
    console.error("RESTORE_DATABASE_URL is not set. Point it at a new, empty database.");
    process.exit(1);
  }
  const { Pool, neonConfig } = await import("@neondatabase/serverless");
  neonConfig.webSocketConstructor = (await import("ws")).default;
  client = new Pool({ connectionString: process.env.RESTORE_DATABASE_URL });
  db = (await import("drizzle-orm/neon-serverless")).drizzle(client);
  migrate = (await import("drizzle-orm/neon-serverless/migrator")).migrate;
}
await migrate(db, { migrationsFolder });
console.log("restored", await load((text, params) => client.query(text, params), data));
await (client.end?.() ?? client.close());
