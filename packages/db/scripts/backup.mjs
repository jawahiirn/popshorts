// Saves a backup of the database in DATABASE_URL to backups/ (not committed). Run: pnpm --filter @popshorts/db backup
import { mkdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { Pool, neonConfig } from "@neondatabase/serverless";
import ws from "ws";
import { dump } from "../src/backup.mjs";

if (!process.env.DATABASE_URL) {
  console.error("DATABASE_URL is not set. Put it in .env.local at the repo root.");
  process.exit(1);
}
neonConfig.webSocketConstructor = ws;
const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const data = await dump((text, params) => pool.query(text, params));
await pool.end();
const dir = new URL("../../../backups/", import.meta.url);
mkdirSync(dir, { recursive: true });
const file = new URL(`popshorts-${data.takenAt.slice(0, 19).replace(/:/g, "-")}.json`, dir);
writeFileSync(file, JSON.stringify(data));
console.log("saved", fileURLToPath(file));
console.log("rows", Object.fromEntries(Object.entries(data.tables).map(([t, rows]) => [t, rows.length])));
