import { describe, expect, it } from "vitest";
import { aggregate, dateLabel, toVideoView } from "../lib/view";

type V = Parameters<typeof toVideoView>;
const video = { id: "v", ownerId: "u", title: "T", topic: "t", kind: "bedtime", style: "comic", seconds: 15, status: "making", runId: null, outputKey: null, createdAt: new Date(), updatedAt: new Date() } as V[0];
const scene = (index: number, extra = {}) => ({ id: `s${index}`, videoId: "v", index, line: `Line ${index}.`, imagePrompt: null, imageKey: null, imageMime: null, audioKey: null, seconds: null, words: null, ...extra }) as V[1][number];
const step = (kind: string, scene: number | null, status: string, extra = {}) =>
  ({ id: `${kind}${scene}`, videoId: "v", kind, scene, status, attempts: 1, provider: null, model: null, errorClass: null, errorMessage: null, startedAt: null, finishedAt: null, createdAt: new Date(), ...extra }) as V[2][number];
const sign = async (k: string) => `https://files.test/${k}`;

describe("aggregate", () => {
  it("is failed if any failed, succeeded only if all did, running when partly done", () => {
    expect(aggregate(["succeeded", "failed"])).toBe("failed");
    expect(aggregate(["succeeded", "succeeded"])).toBe("succeeded");
    expect(aggregate(["succeeded", "waiting"])).toBe("running");
    expect(aggregate(["waiting", "waiting"])).toBe("waiting");
    expect(aggregate(["queued", "waiting"])).toBe("queued");
    expect(aggregate([])).toBe("waiting");
  });
});

describe("toVideoView", () => {
  it("shows progress in real steps, with a count for per-scene steps", async () => {
    const view = await toVideoView(video, [scene(1), scene(2), scene(3)], [
      step("script", null, "succeeded"),
      ...[1, 2, 3].flatMap((n) => [step("voice", n, "succeeded"), step("image", n, n === 1 ? "succeeded" : "running"), step("captions", n, "waiting")]),
      step("render", null, "waiting"),
    ], sign);
    expect(view.steps.find((s) => s.kind === "voice")).toMatchObject({ status: "succeeded" });
    expect(view.steps.find((s) => s.kind === "image")).toMatchObject({ status: "running", detail: "1 of 3" });
    expect(view.scenes.map((s) => s.status)).toEqual(["succeeded", "running", "running"]);
    expect(view.failure).toBeUndefined();
  });
  it("links only pictures that exist, and the MP4 only when ready", async () => {
    const ready = { ...video, status: "ready", outputKey: "videos/v/final.mp4" } as V[0];
    const view = await toVideoView(ready, [scene(1, { imageKey: "videos/v/scene-1.svg" })], [step("image", 1, "succeeded")], sign);
    expect(view.scenes[0].imageUrl).toBe("https://files.test/videos/v/scene-1.svg");
    expect(view.videoUrl).toBe("https://files.test/videos/v/final.mp4");
    expect(view.thumbnailUrl).toBe(view.scenes[0].imageUrl);
    const making = await toVideoView(video, [scene(1, { imageKey: "k" })], [step("image", 1, "running")], sign);
    expect(making.scenes[0].imageUrl).toBeUndefined();
    expect(making.videoUrl).toBeUndefined();
  });
  it.each([
    ["rejected", "image", 4, /safety filter.*Change the wording.*Retry scene 4/s],
    ["retryable", "voice", 2, /did not work after several tries.*Retry scene 2/s],
    ["bad_output", "script", null, /could not be used.*Retry to try again/s],
    ["config", "render", null, /not set up correctly/],
    ["budget", "image", 1, /spending limit/],
  ])("explains a %s failure in %s, and what to press", async (errorClass, kind, n, pattern) => {
    const failed = { ...video, status: "failed" } as V[0];
    const view = await toVideoView(failed, [scene(1), scene(2), scene(4)], [step(kind, n, "failed", { errorClass })], sign);
    expect(view.failure!.message).toMatch(pattern);
    expect(view.failure!.message).toMatch(/nothing was charged|spending limit/);
    expect(view.failure!.sceneIndex).toBe(n ?? 0);
  });
  it("shows the earliest failed step first", async () => {
    const failed = { ...video, status: "failed" } as V[0];
    const view = await toVideoView(failed, [], [step("render", null, "failed", { errorClass: "retryable" }), step("voice", 3, "failed", { errorClass: "retryable" }), step("voice", 2, "failed", { errorClass: "retryable" })], sign);
    expect(view.failure!.title).toBe("Scene 2 has no voice");
  });
});

describe("dateLabel", () => {
  const now = new Date(2026, 11, 26, 12, 0);
  it("says just now, today, yesterday or the date", () => {
    expect(dateLabel(new Date(2026, 11, 26, 11, 59), now)).toBe("just now");
    expect(dateLabel(new Date(2026, 11, 26, 8, 0), now)).toBe("today");
    expect(dateLabel(new Date(2026, 11, 25, 20, 0), now)).toBe("yesterday");
    expect(dateLabel(new Date(2026, 11, 22, 9, 0), now)).toBe("22 December");
  });
});
