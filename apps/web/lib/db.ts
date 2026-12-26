import "server-only";
import { createDb } from "@popshorts/db";
import type { Db } from "@popshorts/db";

let db: Db | undefined;

/** One connection per server instance. Only server code can import this file. */
export function getDb(): Db {
  db ??= createDb();
  return db;
}
