import type { CaptionWord } from "@popshorts/core";
import { send } from "./http";
import type { Fetch } from "./http";
import { normalisePcm, pcmToWav } from "./openai";
import { ProviderError } from "./types";
import type { VoiceMaker } from "./types";

const RATE = 24000; // output_format pcm_24000: raw 16-bit mono little-endian

interface Alignment {
  characters?: string[];
  character_start_times_seconds?: number[];
  character_end_times_seconds?: number[];
}

/**
 * ElevenLabs gives times per character; captions need them per word. A word is a run of non-space
 * characters; it starts when its first character starts and ends when its last one ends. Times are
 * clamped to the audio length. Returns [] if the numbers look wrong, so the caller falls back to even timing.
 */
export function wordsFromAlignment(a: Alignment | null | undefined, seconds: number): CaptionWord[] {
  const chars = a?.characters, s = a?.character_start_times_seconds, e = a?.character_end_times_seconds;
  if (!chars || !s || !e || chars.length !== s.length || chars.length !== e.length) return [];
  const words: CaptionWord[] = [];
  let cur: CaptionWord | null = null;
  for (let i = 0; i < chars.length; i++) {
    if (/\s/.test(chars[i])) {
      cur = null;
      continue;
    }
    if (!cur) {
      cur = { text: "", start: Math.min(s[i], seconds), end: Math.min(e[i], seconds) };
      words.push(cur);
    }
    cur.text += chars[i];
    cur.end = Math.max(cur.end, Math.min(e[i], seconds));
  }
  const ordered = words.every((w, i) => w.end >= w.start && (i === 0 || w.start >= words[i - 1].start));
  return ordered ? words : [];
}

/** ElevenLabs' standard voices (George, Sarah, Alice, Brian, Jessica); "default" uses the configured one. */
const elevenVoices: Record<string, string> = {
  storyteller: "JBFqnCBsd6RMkjVDRZzb",
  reassuring: "EXAVITQu4vr4xnSDxMaL",
  clear: "Xb7hH8MSUJpSbSDYk0k2",
  deep: "nPczCjzI2devNBz1zQrb",
  playful: "cgSgspJ2msm6clMCkdW9",
};

export function elevenlabsVoice(f: Fetch, key: string, model: string, voiceId: string): VoiceMaker {
  return {
    provider: "elevenlabs",
    model,
    async speak({ text, voice }) {
      const res = await send(f, "elevenlabs", `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(elevenVoices[voice ?? ""] ?? voiceId)}/with-timestamps?output_format=pcm_24000`, {
        method: "POST",
        headers: { "content-type": "application/json", "xi-api-key": key },
        body: JSON.stringify({ text, model_id: model }),
      });
      const out = (await res.json()) as { audio_base64?: string; alignment?: Alignment | null; normalized_alignment?: Alignment | null };
      if (!out.audio_base64) throw new ProviderError("bad_output", "No audio came back", "elevenlabs");
      const pcm = Uint8Array.from(Buffer.from(out.audio_base64, "base64"));
      if (pcm.length < RATE / 5) throw new ProviderError("bad_output", "The audio was empty", "elevenlabs");
      const seconds = pcm.length / 2 / RATE;
      // `alignment` follows the text as sent; normalized_alignment spells numbers out. Use the first: its words match the script.
      const words = wordsFromAlignment(out.alignment, seconds);
      return { audio: pcmToWav(normalisePcm(pcm), RATE), mime: "audio/wav", seconds, words: words.length ? words : undefined };
    },
  };
}
