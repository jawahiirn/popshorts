import { perScene, stepKinds } from "@popshorts/core";
import type { ErrorClass, StepKind, StepStatus } from "@popshorts/core";
import type { scenes as scenesTable, steps as stepsTable, videos } from "@popshorts/db";
import type { FailureView, SceneView, StepSummaryView, VideoView } from "@popshorts/ui";

type VideoRow = typeof videos.$inferSelect;
type SceneRow = typeof scenesTable.$inferSelect;
type StepRow = typeof stepsTable.$inferSelect;

/** Turns a storage key into a short-lived link. */
export type Signer = (key: string) => Promise<string>;

const months = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** "just now", "today", "yesterday" or "22 December". */
export function dateLabel(date: Date, now: Date = new Date()): string {
  const minutes = (now.getTime() - date.getTime()) / 60_000;
  if (minutes < 2) return "just now";
  const sameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString();
  if (sameDay(date, now)) return "today";
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (sameDay(date, yesterday)) return "yesterday";
  return `${date.getDate()} ${months[date.getMonth()]}`;
}

/** One status for a group of steps. */
export function aggregate(statuses: StepStatus[]): StepStatus {
  if (statuses.length === 0) return "waiting";
  if (statuses.includes("failed")) return "failed";
  if (statuses.includes("canceled")) return "canceled";
  if (statuses.every((s) => s === "succeeded")) return "succeeded";
  if (statuses.includes("running") || statuses.includes("succeeded")) return "running";
  if (statuses.includes("queued")) return "queued";
  return "waiting";
}

const stepName: Record<StepKind, string> = {
  script: "the script",
  voice: "the voice",
  image: "the picture",
  captions: "the captions",
  render: "putting the video together",
};

function failureFor(step: StepRow): FailureView {
  const n = step.scene ?? 0;
  const press = n > 0 ? `Retry scene ${n}` : "Retry";
  const where = n > 0 ? ` for scene ${n}` : "";
  const kept = "What was made is saved and nothing was charged.";
  const title =
    step.kind === "image" ? `Scene ${n} would not draw`
    : step.kind === "voice" ? `Scene ${n} has no voice`
    : step.kind === "captions" ? `Scene ${n} has no captions`
    : step.kind === "script" ? "The script could not be written"
    : "The video could not be put together";
  const cls = (step.errorClass ?? "retryable") as ErrorClass;
  let message: string;
  switch (cls) {
    case "rejected":
      message = `The safety filter turned down the wording${where}. ${kept} Change the wording below, then press ${press}.`;
      break;
    case "retryable":
      message = `Making ${stepName[step.kind]}${where} did not work after several tries. ${kept} Press ${press} to try again.`;
      break;
    case "bad_output":
      message = `The answer for ${stepName[step.kind]}${where} could not be used, even after trying again. ${kept} Press ${press} to try again.`;
      break;
    case "config":
      message = `PopShorts is not set up correctly for ${stepName[step.kind]}${where}, and retrying will not fix that until the owner does. ${kept}`;
      break;
    case "budget":
      message = `PopShorts has reached its spending limit for now. ${kept} Press ${press} later.`;
      break;
  }
  return { sceneIndex: n, title, message };
}

/** The data for every screen, from database rows. Exhaustive on statuses; no default cases. */
export async function toVideoView(video: VideoRow, sceneRows: SceneRow[], stepRows: StepRow[], sign: Signer): Promise<VideoView> {
  const sceneViews: SceneView[] = await Promise.all(
    sceneRows.map(async (s) => {
      const own = stepRows.filter((st) => st.scene === s.index);
      const image = own.find((st) => st.kind === "image");
      const bad = own.find((st) => st.status === "failed");
      const status: StepStatus = bad ? "failed" : image?.status ?? "waiting";
      return {
        id: s.id,
        index: s.index,
        line: s.line,
        status,
        seconds: s.seconds ?? undefined,
        note: bad ? (bad.errorClass === "rejected" ? "Turned down by the safety filter" : "Did not work") : undefined,
        imageUrl: status === "succeeded" && s.imageKey ? await sign(s.imageKey) : undefined,
      };
    }),
  );

  const summaries: StepSummaryView[] = stepKinds.map((kind) => {
    const group = stepRows.filter((s) => s.kind === kind);
    const status = aggregate(group.map((s) => s.status));
    const done = group.filter((s) => s.status === "succeeded").length;
    const partial = perScene[kind] && group.length > 1 && done > 0 && done < group.length;
    return { kind, status, detail: partial ? `${done} of ${group.length}` : undefined };
  });

  const order = (s: StepRow) => stepKinds.indexOf(s.kind) * 100 + (s.scene ?? 0);
  const firstFailed = [...stepRows].filter((s) => s.status === "failed").sort((a, b) => order(a) - order(b))[0];
  const firstScene = sceneViews.find((s) => s.imageUrl);

  return {
    id: video.id,
    title: video.title,
    kind: video.kind as VideoView["kind"],
    style: video.style as VideoView["style"],
    seconds: video.seconds,
    language: video.language as VideoView["language"],
    status: video.status,
    createdLabel: dateLabel(video.createdAt),
    thumbnailUrl: video.status === "ready" ? firstScene?.imageUrl : undefined,
    editError: video.editError ?? undefined,
    videoUrl: video.status === "ready" && video.outputKey ? await sign(video.outputKey) : undefined,
    scenes: sceneViews,
    steps: summaries,
    failure: video.status === "failed" && firstFailed ? failureFor(firstFailed) : undefined,
  };
}

/** A video in the library, without its scenes. */
export function libraryView(row: VideoRow): VideoView {
  return {
    id: row.id,
    title: row.title,
    kind: row.kind as VideoView["kind"],
    style: row.style as VideoView["style"],
    seconds: row.seconds,
    status: row.status,
    createdLabel: dateLabel(row.createdAt),
    scenes: [],
    steps: [],
  };
}
