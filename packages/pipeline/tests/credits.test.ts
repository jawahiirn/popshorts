import { beforeEach, describe, expect, it } from "vitest";
import { createTestDb } from "@popshorts/db/test";
import { creditLedger, deleteVideoFor, user, videos } from "@popshorts/db";
import type { Db } from "@popshorts/db";
import { defaultLimits, limitsFrom } from "@popshorts/core";
import { fakeProviders } from "@popshorts/providers";
import { memoryStorage } from "@popshorts/storage";
import { LimitReached, createVideo, creditBalance, prepareRetry, runPipeline, settle } from "../src";
import type { PipelineDeps, Spender } from "../src";

let db: Db;
const limits = { freeCredits: 12, dailyCapUsd: 100, videosPerHour: 100, editsPerHour: 100 };
const spender = (over: Partial<Spender> = {}): Spender => ({ limits, real: false, unlimited: false, ...over });
const input = { topic: "a lighthouse keeper", kind: "bedtime", style: "comic", seconds: 15 }; // 5 credits
const deps = (fail = false): PipelineDeps => ({
  db,
  storage: memoryStorage(),
  providers: fakeProviders(fail ? [{ kind: "script", times: 99, errorClass: "config" }] : []),
  renderer: { render: async () => new Uint8Array([1]) },
  sleep: async () => {},
});
const balance = (id = "alice") => creditBalance(db, id, limits);
const count = async () => (await db.select().from(videos)).length;

beforeEach(async () => {
  db = await createTestDb();
  await db.insert(user).values([
    { id: "alice", name: "Alice", email: "alice@example.com" },
    { id: "bob", name: "Bob", email: "bob@example.com" },
  ]);
});

describe("credits", () => {
  it("are taken when a video is made and kept when it succeeds", async () => {
    const id = await createVideo(db, "alice", input, spender());
    expect(await balance()).toBe(7);
    expect(await runPipeline(deps(), id)).toBe("ready");
    await settle(db, id);
    expect(await balance()).toBe(7);
  });
  it("cannot be overspent by two requests at once, and a refused video is not saved", async () => {
    const results = await Promise.allSettled([1, 2, 3].map(() => createVideo(db, "alice", input, spender())));
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(2);
    expect(results.find((r) => r.status === "rejected")).toMatchObject({ reason: expect.any(LimitReached) });
    expect(await balance()).toBe(2);
    expect(await count()).toBe(2);
  });
  it("come back once when a video fails, and are taken again on Retry", async () => {
    const id = await createVideo(db, "alice", input, spender());
    expect(await runPipeline(deps(true), id)).toBe("failed");
    await settle(db, id);
    await settle(db, id);
    expect(await balance()).toBe(12);
    expect(await prepareRetry(db, "alice", id, spender())).toBe(true);
    expect(await balance()).toBe(7);
  });
  it("leave a failed video alone when a Retry cannot be paid for", async () => {
    const id = await createVideo(db, "alice", input, spender());
    await runPipeline(deps(true), id);
    await expect(prepareRetry(db, "alice", id, spender({ limits: { ...limits, freeCredits: 0 } }))).rejects.toThrow(LimitReached);
    expect((await db.select().from(videos))[0].status).toBe("failed");
  });
  it("are not won back by deleting a finished video", async () => {
    const id = await createVideo(db, "alice", input, spender());
    await runPipeline(deps(), id);
    expect(await deleteVideoFor(db, "alice", id)).toBe(true);
    expect(await balance()).toBe(7);
    expect(await db.select().from(creditLedger)).toHaveLength(1);
  });
  it("are not needed by the owner", async () => {
    await createVideo(db, "alice", { ...input, seconds: 60 }, spender({ unlimited: true, limits: { ...limits, freeCredits: 0 } }));
    expect(await count()).toBe(1);
  });
});

describe("limits", () => {
  it("stops everyone, the owner too, at the daily spending cap", async () => {
    const tight = spender({ unlimited: true, real: true, limits: { ...limits, dailyCapUsd: 0.2 } });
    await createVideo(db, "alice", input, tight); // about $0.135
    await expect(createVideo(db, "bob", input, tight)).rejects.toThrow(/spending limit for today/);
    await createVideo(db, "bob", input, { ...tight, now: new Date(Date.now() + 2 * 86_400_000) });
    expect(await count()).toBe(2);
  });
  it("stops one account that starts too many videos in an hour", async () => {
    const two = spender({ unlimited: true, limits: { ...limits, videosPerHour: 2 } });
    await createVideo(db, "alice", input, two);
    await createVideo(db, "alice", input, two);
    await expect(createVideo(db, "alice", input, two)).rejects.toThrow(/last hour/);
    await createVideo(db, "bob", input, two);
    await createVideo(db, "alice", input, { ...two, now: new Date(Date.now() + 2 * 3_600_000) });
  });
  it("come from the environment, and ignore nonsense", () => {
    expect(limitsFrom({})).toEqual(defaultLimits);
    expect(limitsFrom({ FREE_CREDITS: "0", DAILY_SPEND_CAP_USD: "2.5", VIDEOS_PER_HOUR: "abc" })).toEqual({ freeCredits: 0, dailyCapUsd: 2.5, videosPerHour: 6, editsPerHour: 20 });
  });
});

describe("deleting a video while it is being made", () => {
  it("stops the run before the next paid step", async () => {
    const id = await createVideo(db, "alice", input, spender());
    const d = deps();
    let pictures = 0;
    const real = d.providers;
    d.providers = {
      ...real,
      script: { ...real.script, write: async (i) => { const out = await real.script.write(i); await deleteVideoFor(db, "alice", id); return out; } },
      image: { ...real.image, draw: async (i) => (pictures++, real.image.draw(i)) },
    };
    expect(await runPipeline(d, id)).toBe("failed");
    expect(pictures).toBe(0);
  });
});
