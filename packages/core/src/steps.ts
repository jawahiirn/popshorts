// Pipeline rules. Pure: no database, no provider, no Trigger.dev, no Next.js.

export type StepStatus = "waiting" | "queued" | "running" | "succeeded" | "failed" | "canceled";
export type StepKind = "script" | "voice" | "image" | "captions" | "render";
export type VideoStatus = "making" | "ready" | "failed";

export const stepStatuses: StepStatus[] = ["waiting", "queued", "running", "succeeded", "failed", "canceled"];
export const stepKinds: StepKind[] = ["script", "voice", "image", "captions", "render"];

/** Steps that exist once per scene. */
export const perScene: Record<StepKind, boolean> = { script: false, voice: true, image: true, captions: true, render: false };

export interface StepRef {
  kind: StepKind;
  /** 1-based scene number, or null for script and render. */
  scene: number | null;
}

export interface StepState extends StepRef {
  status: StepStatus;
}

export const sceneCountFor = { 15: 3, 30: 5, 60: 8 } as const;
export type Seconds = keyof typeof sceneCountFor;

export function isSeconds(n: number): n is Seconds {
  return n === 15 || n === 30 || n === 60;
}

/**
 * Spoken words a second, from measured stories: Arabic ran at 1.4, and Hindi took 18 s for 15 s of words
 * at 2.5. Languages not listed have not been measured and use the English pace.
 */
const wordsPerSecond: Record<string, number> = { en: 2.5, hi: 2.1, ar: 1.4 };

export function wordBudget(sceneSeconds: number, language = "en"): number {
  return Math.max(3, Math.round(sceneSeconds * (wordsPerSecond[language] ?? wordsPerSecond.en)));
}

const key = (s: StepRef) => `${s.kind}:${s.scene ?? 0}`;

/** Every step a video of `sceneCount` scenes needs, in running order. */
export function planSteps(sceneCount: number): StepRef[] {
  const out: StepRef[] = [{ kind: "script", scene: null }];
  for (let i = 1; i <= sceneCount; i++) {
    out.push({ kind: "voice", scene: i }, { kind: "image", scene: i }, { kind: "captions", scene: i });
  }
  out.push({ kind: "render", scene: null });
  return out;
}

/** What must have succeeded before this step may run. */
export function dependencies(step: StepRef, sceneCount: number): StepRef[] {
  switch (step.kind) {
    case "script":
      return [];
    case "voice":
    case "image":
      return [{ kind: "script", scene: null }];
    case "captions":
      return [{ kind: "voice", scene: step.scene }];
    case "render": {
      const deps: StepRef[] = [];
      for (let i = 1; i <= sceneCount; i++) deps.push({ kind: "image", scene: i }, { kind: "captions", scene: i });
      return deps;
    }
  }
}

/** Steps that can start now: not finished, and every dependency has succeeded. */
export function runnable<T extends StepState>(steps: T[], sceneCount: number): T[] {
  const status = new Map(steps.map((s) => [key(s), s.status]));
  return steps.filter(
    (s) =>
      (s.status === "waiting" || s.status === "queued") &&
      dependencies(s, sceneCount).every((d) => status.get(key(d)) === "succeeded"),
  );
}

/** The video's status from its steps. A failed step fails the video; everything succeeded means ready. */
export function videoStatus(steps: StepState[]): VideoStatus {
  if (steps.some((s) => s.status === "failed" || s.status === "canceled")) return "failed";
  if (steps.length > 0 && steps.every((s) => s.status === "succeeded")) return "ready";
  return "making";
}

/** Retry: failed and canceled steps start over; finished steps stay finished. */
export function resetForRetry(steps: StepState[]): StepState[] {
  return steps.map((s) => (s.status === "failed" || s.status === "canceled" ? { ...s, status: "waiting" } : s));
}

/** The wording of a scene changed: its own steps and the render must run again. */
export function invalidateScene(steps: StepState[], scene: number): StepState[] {
  return steps.map((s) => {
    const affected = s.scene === scene || s.kind === "render";
    return affected && s.kind !== "script" ? { ...s, status: "waiting" } : s;
  });
}

const allowed: Record<StepStatus, StepStatus[]> = {
  waiting: ["queued", "running", "canceled"],
  queued: ["running", "canceled", "waiting"],
  running: ["succeeded", "failed", "canceled", "waiting"],
  succeeded: ["waiting"], // only through invalidation
  failed: ["waiting", "queued"],
  canceled: ["waiting"],
};

export function canTransition(from: StepStatus, to: StepStatus): boolean {
  return from === to || allowed[from].includes(to);
}

/** How a step failed. Decides whether to try again. */
export type ErrorClass = "retryable" | "bad_output" | "rejected" | "config" | "budget";

export interface RetryPolicy {
  attempts: number;
  firstBackoffMs: number;
}

export const retryPolicy: Record<StepKind, RetryPolicy> = {
  script: { attempts: 3, firstBackoffMs: 5_000 },
  voice: { attempts: 4, firstBackoffMs: 5_000 },
  image: { attempts: 4, firstBackoffMs: 10_000 },
  captions: { attempts: 4, firstBackoffMs: 10_000 },
  render: { attempts: 2, firstBackoffMs: 60_000 },
};

/** Should the step run again after this failure, given how many attempts it has used? */
export function shouldRetry(kind: StepKind, errorClass: ErrorClass, attemptsUsed: number): boolean {
  switch (errorClass) {
    case "retryable":
      return attemptsUsed < retryPolicy[kind].attempts;
    case "bad_output":
      return attemptsUsed < Math.min(retryPolicy[kind].attempts, 3); // at most twice more
    case "rejected":
    case "config":
    case "budget":
      return false;
  }
}

export function backoffMs(kind: StepKind, attemptsUsed: number): number {
  return retryPolicy[kind].firstBackoffMs * 2 ** Math.max(0, attemptsUsed - 1);
}

export function stepKey(s: StepRef): string {
  return key(s);
}
