// View types owned by the UI. The web app maps database rows to these.
// Step statuses are the architecture's; handle each one, with no default case.
export type StepStatus = "waiting" | "queued" | "running" | "succeeded" | "failed" | "canceled";
export type StepKind = "script" | "voice" | "image" | "captions" | "render";
export type StoryKind = "bedtime" | "thriller" | "comedy" | "funfact";
export type ArtStyle = "realistic" | "cartoon" | "watercolour" | "comic" | "poster";
export type VideoStatus = "making" | "ready" | "failed";

/** Names of the hand-drawn sample frames (see art.ts). Real videos use imageUrl instead. */
export type SampleArt =
  | "beam" | "letter" | "shore" | "window" | "signal"
  | "octopus" | "door" | "cat" | "hearts";

export interface SceneView {
  id: string;
  index: number; // 1-based
  line: string; // the narration
  /** Status of this scene's picture step. */
  status: StepStatus;
  imageUrl?: string;
  sample?: SampleArt;
  /** One short line under the picture, such as "Second try. The image service was busy." */
  note?: string;
  /** Length of the scene in seconds, when known. */
  seconds?: number;
}

export interface StepSummaryView {
  kind: StepKind;
  status: StepStatus;
  /** For example "3 of 5". */
  detail?: string;
}

export interface FailureView {
  /** The scene that failed, or 0 when the failure is not in one scene (script, render). */
  sceneIndex: number;
  /** A short heading, such as "Scene 4 would not draw". */
  title: string;
  /** What failed, what was kept, what it cost and what to press, in plain words. */
  message: string;
}

export interface VideoView {
  id: string;
  title: string;
  kind: StoryKind;
  style: ArtStyle;
  seconds: number;
  language?: LanguageId;
  status: VideoStatus;
  /** For example "today" or "22 December". */
  createdLabel: string;
  /** Picture for the library and the player poster, when the video has one. */
  thumbnailUrl?: string;
  /** Address of the finished MP4, when ready. */
  videoUrl?: string;
  scenes: SceneView[];
  steps: StepSummaryView[];
  failure?: FailureView;
  /** Why the last change to a scene did not happen. */
  editError?: string;
}

export type VoiceId = "default" | "storyteller" | "reassuring" | "clear" | "deep" | "playful";
export type LanguageId = "en" | "es" | "fr" | "de" | "hi" | "ar";

export type CaptionLookId = "boxes" | "outline" | "bar";
export type MusicId = "none" | "calm" | "bright" | "tense";

export interface CreateInput {
  captions: CaptionLookId;
  music: MusicId;
  voice: VoiceId;
  language: LanguageId;
  kind: StoryKind;
  topic: string;
  seconds: 15 | 30 | 60;
  style: ArtStyle;
}

export const storyKinds: { value: StoryKind; label: string }[] = [
  { value: "bedtime", label: "bedtime story" },
  { value: "thriller", label: "thriller" },
  { value: "comedy", label: "comedy" },
  { value: "funfact", label: "fun fact" },
];

export const artStyles: { value: ArtStyle; label: string }[] = [
  { value: "realistic", label: "Realistic" },
  { value: "cartoon", label: "Cartoon" },
  { value: "watercolour", label: "Watercolour" },
  { value: "comic", label: "Comic" },
  { value: "poster", label: "Crime poster" },
];

/** The voices someone can pick. "default" is only for videos made before there was a choice. */
export const voiceOptions: { value: VoiceId; label: string }[] = [
  { value: "storyteller", label: "a warm storyteller" },
  { value: "reassuring", label: "a calm woman" },
  { value: "clear", label: "a clear British woman" },
  { value: "deep", label: "a deep-voiced man" },
  { value: "playful", label: "a bright, playful woman" },
];

export const languageOptions: { value: LanguageId; label: string }[] = [
  { value: "en", label: "English" },
  { value: "es", label: "Spanish" },
  { value: "fr", label: "French" },
  { value: "de", label: "German" },
  { value: "hi", label: "Hindi" },
  { value: "ar", label: "Arabic" },
];

export const captionOptions: { value: CaptionLookId; label: string }[] = [
  { value: "boxes", label: "boxed" },
  { value: "outline", label: "outlined" },
  { value: "bar", label: "subtitle bar" },
];

export const musicOptions: { value: MusicId; label: string }[] = [
  { value: "none", label: "no" },
  { value: "calm", label: "calm" },
  { value: "bright", label: "bright" },
  { value: "tense", label: "tense" },
];

export const stepLabels: Record<StepKind, string> = {
  script: "Script",
  voice: "Voices",
  image: "Pictures",
  captions: "Captions",
  render: "Your MP4",
};
