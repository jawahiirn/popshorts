import { beforeEach, describe, expect, it } from "vitest";
import { createTestDb } from "@popshorts/db/test";
import { scenes, steps, user, videos } from "@popshorts/db";
import type { Db } from "@popshorts/db";
import { fakeProviders } from "@popshorts/providers";
import type { Fault } from "@popshorts/providers";
import { memoryStorage } from "@popshorts/storage";
import { LimitReached, abandonVideo, createVideo, creditBalance, editScene, runPipeline } from "../src";
import type { PipelineDeps, Spender } from "../src";

let db: Db;
let storage = memoryStorage();
let renders = 0;
const limits = { freeCredits: 12, dailyCapUsd: 100, videosPerHour: 100, editsPerHour: 2 };
const spender = (): Spender => ({ limits, real: false, unlimited: false });
const deps = (faults: Fault[] = []): PipelineDeps => ({
  db,
  storage,
  providers: fakeProviders(faults),
  renderer: { render: async () => new Uint8Array([++renders]) },
  sleep: async () => {},
});
const balance = () => creditBalance(db, "alice", limits);
const video = async () => (await db.select().from(videos))[0];
const scene = async (index: number) => (await db.select().from(scenes)).find((s) => s.index === index)!;
const attempts = async () => Object.fromEntries((await db.select().from(steps)).map((s) => [`${s.kind}${s.scene ?? ""}`, s.attempts]));

async function ready(): Promise<string> {
  const id = await createVideo(db, "alice", { topic: "a lighthouse keeper", kind: "bedtime", style: "comic", seconds: 15 }, spender());
  await runPipeline(deps(), id);
  return id;
}

beforeEach(async () => {
  db = await createTestDb();
  storage = memoryStorage();
  renders = 0;
  await db.insert(user).values([
    { id: "alice", name: "Alice", email: "alice@example.com" },
    { id: "bob", name: "Bob", email: "bob@example.com" },
  ]);
});

describe("changing one scene", () => {
  it("redoes only that scene's voice and captions, and the render, for one credit", async () => {
    const id = await ready();
    const before = await scene(2);
    expect(await editScene(db, "alice", id, 2, { line: "A brand new line about the sea." }, spender())).toBe(true);
    expect(await runPipeline(deps(), id)).toBe("ready");
    const after = await scene(2);
    expect(after.line).toBe("A brand new line about the sea.");
    expect(after.audioKey).not.toBe(before.audioKey);
    expect(after.imageKey).toBe(before.imageKey);
    expect(await attempts()).toMatchObject({ script: 1, voice1: 1, voice2: 2, captions2: 2, image2: 1, voice3: 1, render: 2 });
    expect((await video()).edit).toBeNull();
    expect(await balance()).toBe(6); // 12 - 5 - 1
  });

  it("redraws only the picture when asked, keeping the voice", async () => {
    const id = await ready();
    const before = await scene(1);
    expect(await editScene(db, "alice", id, 1, { redraw: true, picture: "make it snow" }, spender())).toBe(true);
    await runPipeline(deps(), id);
    const after = await scene(1);
    expect(after.imagePrompt).toContain("Change: make it snow");
    expect(after.imageKey).not.toBe(before.imageKey);
    expect(after.audioKey).toBe(before.audioKey);
    expect(await attempts()).toMatchObject({ voice1: 1, image1: 2, render: 2 });
  });

  it("puts the finished video back and returns the credit when it fails", async () => {
    const id = await ready();
    const [before, made] = [await scene(2), await video()];
    await editScene(db, "alice", id, 2, { line: "This one will FAIL to draw.", redraw: true }, spender());
    expect(await runPipeline(deps(), id)).toBe("ready");
    expect(await scene(2)).toEqual(before);
    const now = await video();
    expect(now.status).toBe("ready");
    expect(now.outputKey).toBe(made.outputKey);
    expect(now.editError).toMatch(/safety filter.*nothing was charged/);
    expect((await storage.get(before.audioKey!)).length).toBeGreaterThan(0);
    expect((await db.select().from(steps)).every((s) => s.status === "succeeded")).toBe(true);
    expect(await balance()).toBe(7);
  });

  it("is also undone when the job dies", async () => {
    const id = await ready();
    const before = await scene(3);
    await editScene(db, "alice", id, 3, { line: "Something else entirely." }, spender());
    expect(await abandonVideo(db, id, "retryable", "gone")).toBe(true);
    expect((await video()).status).toBe("ready");
    expect(await scene(3)).toEqual(before);
    expect(await balance()).toBe(7);
  });

  it("is refused for another person's video, an unchanged line, a second change at once and past the hourly limit", async () => {
    const id = await ready();
    expect(await editScene(db, "bob", id, 1, { redraw: true }, spender())).toBe(false);
    expect(await editScene(db, "alice", id, 1, { line: (await scene(1)).line }, spender())).toBe(false);
    expect(await editScene(db, "alice", id, 1, { redraw: true }, spender())).toBe(true);
    expect(await editScene(db, "alice", id, 2, { redraw: true }, spender())).toBe(false);
    await runPipeline(deps(), id);
    await editScene(db, "alice", id, 2, { redraw: true }, spender());
    await runPipeline(deps(), id);
    await expect(editScene(db, "alice", id, 3, { redraw: true }, spender())).rejects.toThrow(LimitReached);
    expect((await video()).status).toBe("ready");
  });
});

describe("voice and language", () => {
  const input = { topic: "a lighthouse keeper", kind: "bedtime", style: "comic", seconds: 15 };
  it("reach the script writer and the voice, and default for a form that does not send them", async () => {
    await createVideo(db, "alice", input);
    expect(await video()).toMatchObject({ voice: "default", language: "en" });
    await db.delete(videos);
    const id = await createVideo(db, "alice", { ...input, voice: "deep", language: "es" });
    const seen: unknown[] = [];
    const fake = fakeProviders();
    await runPipeline(
      {
        ...deps(),
        providers: {
          ...fake,
          script: { ...fake.script, write: (i) => (seen.push(i.language), fake.script.write(i)) },
          voice: { ...fake.voice, speak: (i) => (seen.push(i.voice), fake.voice.speak(i)) },
        },
      },
      id,
    );
    expect(seen).toEqual(["Spanish", "deep", "deep", "deep"]);
  });
  it("must be ones that exist", async () => {
    await expect(createVideo(db, "alice", { ...input, voice: "robot" })).rejects.toThrow(/voice/);
    await expect(createVideo(db, "alice", { ...input, language: "xx" })).rejects.toThrow(/language/);
  });
});

describe("caption look and music", () => {
  const input = { topic: "a lighthouse keeper", kind: "bedtime", style: "comic", seconds: 15 };
  it("reach the renderer, with a music file only when music was asked for", async () => {
    const seen: { captionLook: string; musicUrl?: string }[] = [];
    const watching = { ...deps(), renderer: { render: async (s: { captionLook: string; musicUrl?: string }) => (seen.push(s), new Uint8Array([1])) } };
    await runPipeline(watching, await createVideo(db, "alice", input));
    const id = await createVideo(db, "alice", { ...input, captions: "bar", music: "calm" });
    await runPipeline(watching, id);
    expect(seen[0]).toMatchObject({ captionLook: "boxes", musicUrl: undefined });
    expect(seen[1].captionLook).toBe("bar");
    expect((await storage.get(`videos/${id}/music.wav`)).length).toBeGreaterThan(44);
  });
  it("must be ones that exist", async () => {
    await expect(createVideo(db, "alice", { ...input, captions: "wavy" })).rejects.toThrow(/caption/);
    await expect(createVideo(db, "alice", { ...input, music: "rock" })).rejects.toThrow(/music/);
  });
});
