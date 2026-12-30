import type { CaptionWord, ErrorClass } from "@popshorts/core";

/** Every adapter turns its failures into one of these classes (see architecture 4.3). */
export class ProviderError extends Error {
  constructor(
    public readonly errorClass: ErrorClass,
    message: string,
    public readonly provider?: string,
  ) {
    super(message);
    this.name = "ProviderError";
  }
}

export interface ScriptInput {
  topic: string;
  kind: string;
  style: string;
  seconds: number;
  scenes: number;
  wordsPerScene: number;
  /** English name of the language the narration is written in. */
  language: string;
}
export interface ScriptResult {
  title: string;
  scenes: { line: string; imagePrompt: string }[];
}
export interface Described {
  /** Provider id and model, recorded on the step. */
  provider: string;
  model: string;
}
export interface ScriptWriter extends Described {
  write(input: ScriptInput): Promise<ScriptResult>;
}
export interface VoiceMaker extends Described {
  speak(input: { text: string; /** One of core's voice ids. */ voice?: string }): Promise<{ audio: Uint8Array; mime: string; seconds: number; /** Real word timings, when the voice service gives them. */ words?: CaptionWord[] }>;
}
export interface ImageMaker extends Described {
  draw(input: { prompt: string; line: string; style: string }): Promise<{ bytes: Uint8Array; mime: string }>;
}
export interface Captioner extends Described {
  words(input: { text: string; seconds: number; audio?: Uint8Array }): Promise<CaptionWord[]>;
}

export interface Providers {
  script: ScriptWriter;
  voice: VoiceMaker;
  image: ImageMaker;
  captions: Captioner;
}
