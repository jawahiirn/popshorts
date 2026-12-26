// Sample data for phase 2. Nothing here is real output; every screen says so.
import type { SceneView, StepSummaryView, VideoView } from "@popshorts/ui";

const lines = [
  "Every night, old Amaro wrote one letter and gave it to the sea.",
  "He never signed them. He never expected a reply.",
  "One winter, the tide brought back a bottle that was not his.",
  "Inside, in a child\u2019s hand: \u201CAre you the light I see?\u201D",
  "So that night, Amaro blinked the lamp twice.",
];
const art = ["beam", "letter", "shore", "window", "signal"] as const;
export const sampleSeconds = [5.8, 5.1, 6.2, 6.4, 5.5];

function scenes(statuses: SceneView["status"][], notes: Record<number, string> = {}): SceneView[] {
  return lines.map((line, i) => ({
    id: `s${i + 1}`,
    index: i + 1,
    line,
    sample: art[i],
    status: statuses[i],
    note: notes[i + 1],
    seconds: sampleSeconds[i],
  }));
}

const base = { kind: "bedtime", style: "watercolour", seconds: 29 } as const;

export const readyVideo: VideoView = {
  ...base,
  id: "sample-ready",
  title: "The keeper who wrote to the sea",
  status: "ready",
  createdLabel: "today",
  scenes: scenes(Array(5).fill("succeeded")),
  steps: [],
};

const makingSteps: StepSummaryView[] = [
  { kind: "script", status: "succeeded" },
  { kind: "voice", status: "succeeded" },
  { kind: "image", status: "running", detail: "3 of 5" },
  { kind: "captions", status: "waiting" },
  { kind: "render", status: "waiting" },
];

export const makingVideo: VideoView = {
  ...base,
  id: "sample-making",
  title: "The keeper who wrote to the sea",
  status: "making",
  createdLabel: "just now",
  scenes: scenes(["succeeded", "succeeded", "succeeded", "running", "queued"], {
    4: "Second try. The image service was busy.",
  }),
  steps: makingSteps,
};

export const failedVideo: VideoView = {
  ...base,
  id: "sample-failed",
  title: "The keeper who wrote to the sea",
  status: "failed",
  createdLabel: "yesterday",
  scenes: scenes(["succeeded", "succeeded", "succeeded", "failed", "waiting"], {
    4: "Turned down by the safety filter",
  }),
  steps: makingSteps.map((s) => (s.kind === "image" ? { ...s, status: "failed" as const, detail: "scene 4 failed" } : s)),
  failure: {
    sceneIndex: 4,
    title: "Scene 4 would not draw",
    message:
      "The image service\u2019s safety filter turned down the wording of scene 4. The other scenes are saved and no credits were taken. Change the wording below, then press Retry scene 4.",
  },
};

export const libraryVideos: VideoView[] = [
  readyVideo,
  { ...makingVideo, id: "sample-lib-making", title: "Why an octopus has three hearts", kind: "funfact", style: "cartoon" },
  { ...failedVideo, id: "sample-lib-failed", title: "The knock at 3:07", kind: "thriller", style: "poster" },
  {
    ...readyVideo,
    id: "sample-lib-cat",
    title: "My cat applies for a job",
    kind: "comedy",
    style: "cartoon",
    seconds: 16,
    createdLabel: "22 December",
    scenes: [{ id: "c1", index: 1, line: "My cat applies for a job.", status: "succeeded", sample: "cat" }],
  },
];

export const nav = [
  { label: "New story", href: "/" },
  { label: "Shelf", href: "/library" },
];
export const credits = "30 credits";
export const costCredits = 10;
export const sampleBanner = "Sample data. Nothing here is real yet: no video is made, and nothing is saved.";
