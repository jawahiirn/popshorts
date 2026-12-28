import { describe, expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { fileURLToPath } from "node:url";
import { dump, load } from "../src/backup.mjs";
import { account, creditLedger, scenes, session, steps, user, videos } from "../src";

async function empty() {
  const client = new PGlite();
  const db = drizzle(client);
  await migrate(db, { migrationsFolder: fileURLToPath(new URL("../drizzle", import.meta.url)) });
  return { db, query: (text: string, params?: unknown[]) => client.query(text, params) };
}

describe("backup and restore", () => {
  it("brings every row back, without sessions or sign-in tokens, and never into a used database", async () => {
    const from = await empty();
    await from.db.insert(user).values({ id: "u1", name: "A", email: "a@example.com" });
    await from.db.insert(account).values({ id: "a1", accountId: "1", providerId: "github", userId: "u1", accessToken: "secret-token" });
    await from.db.insert(session).values({ id: "s1", token: "secret-session", userId: "u1", expiresAt: new Date() });
    const [v] = await from.db.insert(videos).values({ ownerId: "u1", title: "t", topic: "x", kind: "bedtime", style: "comic", seconds: 15 }).returning();
    await from.db.insert(scenes).values({ videoId: v.id, index: 1, line: "Hi.", seconds: 1.5, words: [{ text: "Hi.", start: 0, end: 1.5 }] });
    await from.db.insert(steps).values({ videoId: v.id, kind: "script", scene: null });
    await from.db.insert(creditLedger).values({ userId: "u1", videoId: v.id, amount: -5 });

    const data = await dump(from.query);
    expect(JSON.stringify(data)).not.toContain("secret-");

    const to = await empty();
    expect(await load(to.query, data)).toEqual({ user: 1, account: 1, videos: 1, scenes: 1, steps: 1, credit_ledger: 1 });
    expect((await dump(to.query)).tables).toEqual(data.tables);
    await expect(load(to.query, data)).rejects.toThrow(/not empty/);
  });
});
