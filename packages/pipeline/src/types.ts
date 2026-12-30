import type { CaptionLook, CaptionWord } from "@popshorts/core";
import type { Db } from "@popshorts/db";
import type { Providers } from "@popshorts/providers";
import type { Storage } from "@popshorts/storage";

export interface RenderScene {
  line: string;
  seconds: number;
  /** Inline SVG, when the picture is one. */
  imageSvg?: string;
  /** A link to the picture, otherwise. */
  imageUrl?: string;
  /** A link to this scene's narration. */
  audioUrl?: string;
  words: CaptionWord[];
}

/** Turns scenes into an MP4. The real one is Remotion inside a Trigger.dev task. */
export interface Renderer {
  render(input: { scenes: RenderScene[]; captionLook: CaptionLook; musicUrl?: string }): Promise<Uint8Array>;
}

export interface PipelineDeps {
  db: Db;
  storage: Storage;
  providers: Providers;
  renderer: Renderer;
  /** Replaceable so tests do not wait. */
  sleep?: (ms: number) => Promise<void>;
  /** Steps running at once. */
  concurrency?: number;
  log?: (message: string, data?: Record<string, unknown>) => void;
}
