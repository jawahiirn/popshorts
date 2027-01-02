import { describe, expect, it } from "vitest";
import {
  backoffMs, canTransition, dependencies, invalidateScene, planSteps, resetForRetry, runnable, sceneCountFor,
  shouldRetry, stepStatuses, videoStatus, wordBudget,
} from "../src";
import type { StepState } from "../src";

const fresh = (n: number): StepState[] => planSteps(n).map((s) => ({ ...s, status: "waiting" }));
const set = (steps: StepState[], kind: string, scene: number | null, status: StepState["status"]) =>
  steps.map((s) => (s.kind === kind && s.scene === scene ? { ...s, status } : s));

describe("planning", () => {
  it("plans script, three steps per scene, and render", () => {
    const plan = planSteps(5);
    expect(plan).toHaveLength(1 + 5 * 3 + 1);
    expect(plan[0]).toEqual({ kind: "script", scene: null });
    expect(plan.at(-1)).toEqual({ kind: "render", scene: null });
  });
  it("maps lengths to scene counts and words", () => {
    expect(sceneCountFor[15]).toBe(3);
    expect(sceneCountFor[60]).toBe(8);
    expect(wordBudget(6)).toBe(15);
    expect(wordBudget(0.2)).toBe(3);
    expect(wordBudget(5, "ar")).toBe(7);
    expect(wordBudget(5, "hi")).toBe(11);
    expect(wordBudget(5, "fr")).toBe(wordBudget(5));
  });
});

describe("what can run", () => {
  it("starts with the script only", () => {
    expect(runnable(fresh(2), 2).map((s) => s.kind)).toEqual(["script"]);
  });
  it("opens voice and image for every scene once the script is done", () => {
    const steps = set(fresh(2), "script", null, "succeeded");
    const r = runnable(steps, 2).map((s) => `${s.kind}${s.scene}`);
    expect(r.sort()).toEqual(["image1", "image2", "voice1", "voice2"]);
  });
  it("captions wait for their own scene's voice", () => {
    let steps = set(fresh(2), "script", null, "succeeded");
    steps = set(steps, "voice", 1, "succeeded");
    expect(runnable(steps, 2).map((s) => `${s.kind}${s.scene}`)).toContain("captions1");
    expect(runnable(steps, 2).map((s) => `${s.kind}${s.scene}`)).not.toContain("captions2");
  });
  it("render waits for every image and caption", () => {
    let steps = fresh(1).map((s) => ({ ...s, status: "succeeded" as const }));
    steps = set(steps, "render", null, "waiting");
    expect(runnable(steps, 1).map((s) => s.kind)).toEqual(["render"]);
    steps = set(steps, "image", 1, "running");
    expect(runnable(steps, 1)).toEqual([]);
    expect(dependencies({ kind: "render", scene: null }, 2)).toHaveLength(4);
  });
  it("does not run a running or finished step again", () => {
    const steps = set(set(fresh(1), "script", null, "running"), "voice", 1, "succeeded");
    // The running script and finished voice are not offered again; only captions, which voice unlocked.
    expect(runnable(steps, 1).map((s) => s.kind)).toEqual(["captions"]);
  });
});

describe("video status", () => {
  it("is making, ready or failed", () => {
    expect(videoStatus(fresh(1))).toBe("making");
    expect(videoStatus(fresh(1).map((s) => ({ ...s, status: "succeeded" })))).toBe("ready");
    expect(videoStatus(set(fresh(1), "image", 1, "failed"))).toBe("failed");
    expect(videoStatus([])).toBe("making");
  });
});

describe("retry and edits", () => {
  it("retry restarts only failed and canceled steps", () => {
    let steps = fresh(2).map((s) => ({ ...s, status: "succeeded" as const }));
    steps = set(steps, "image", 2, "failed");
    steps = set(steps, "render", null, "canceled");
    const after = resetForRetry(steps);
    expect(after.filter((s) => s.status === "waiting").map((s) => `${s.kind}${s.scene ?? ""}`)).toEqual(["image2", "render"]);
    expect(after.filter((s) => s.status === "succeeded")).toHaveLength(steps.length - 2);
  });
  it("editing a scene redoes that scene and the render, not the script or other scenes", () => {
    const steps = fresh(2).map((s) => ({ ...s, status: "succeeded" as const }));
    const after = invalidateScene(steps, 2);
    const waiting = after.filter((s) => s.status === "waiting").map((s) => `${s.kind}${s.scene ?? ""}`).sort();
    expect(waiting).toEqual(["captions2", "image2", "render", "voice2"]);
  });
  it("knows which moves are legal", () => {
    expect(canTransition("waiting", "running")).toBe(true);
    expect(canTransition("running", "succeeded")).toBe(true);
    expect(canTransition("waiting", "succeeded")).toBe(false);
    expect(canTransition("succeeded", "running")).toBe(false);
    expect(stepStatuses.every((s) => canTransition(s, s))).toBe(true);
  });
});

describe("error classes", () => {
  it("retries transient errors up to the limit, with doubling backoff", () => {
    expect(shouldRetry("image", "retryable", 1)).toBe(true);
    expect(shouldRetry("image", "retryable", 4)).toBe(false);
    expect(shouldRetry("render", "retryable", 2)).toBe(false);
    expect(backoffMs("image", 1)).toBe(10_000);
    expect(backoffMs("image", 3)).toBe(40_000);
  });
  it("never retries rejected, config or budget errors", () => {
    for (const c of ["rejected", "config", "budget"] as const) expect(shouldRetry("script", c, 1)).toBe(false);
  });
  it("retries bad output at most twice more", () => {
    expect(shouldRetry("script", "bad_output", 2)).toBe(true);
    expect(shouldRetry("script", "bad_output", 3)).toBe(false);
  });
});
