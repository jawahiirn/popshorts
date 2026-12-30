import { evenWordTimings } from "@popshorts/core";
import { send } from "./http";
import type { Fetch } from "./http";
import { ProviderError } from "./types";
import type { Captioner, ImageMaker, ScriptWriter, VoiceMaker } from "./types";

const API = "https://api.openai.com/v1";
const headers = (key: string) => ({ "content-type": "application/json", authorization: `Bearer ${key}` });

const lookByStyle: Record<string, string> = {
  realistic: "photorealistic, natural light, cinematic",
  cartoon: "bright cartoon illustration, bold outlines",
  watercolour: "soft watercolour painting, paper texture",
  comic: "comic book panel, inked lines, halftone",
  poster: "vintage crime poster, high contrast, limited palette",
};

interface Chat {
  choices?: { finish_reason?: string; message?: { content?: string | null; refusal?: string | null } }[];
}

export function openaiScript(f: Fetch, key: string, model: string): ScriptWriter {
  return {
    provider: "openai",
    model,
    async write(i) {
      const prompt = [
        `Write a ${i.seconds}-second narrated short video about: ${i.topic}`,
        `Kind: ${i.kind}. Visual style: ${i.style}.`,
        `Write the "title" and every "line" in ${i.language}. Write every "imagePrompt" in English.`,
        `Exactly ${i.scenes} scenes. Each scene's "line" is what the narrator says: about ${i.wordsPerScene} words, plain spoken language, no stage directions.`,
        `Each scene's "imagePrompt" describes one picture for that line, with no text or captions in the picture and no real people's names.`,
        `Each picture is drawn separately by an artist who sees only its own imagePrompt. So repeat, in every imagePrompt that shows them, the same full description of each recurring character (age, gender, hair, clothes) and of the setting.`,
        `Give the video a short "title".`,
      ].join("\n");
      const res = await send(f, "openai", `${API}/chat/completions`, {
        method: "POST",
        headers: headers(key),
        body: JSON.stringify({
          model,
          messages: [{ role: "user", content: prompt }],
          response_format: {
            type: "json_schema",
            json_schema: {
              name: "script",
              strict: true,
              schema: {
                type: "object",
                additionalProperties: false,
                required: ["title", "scenes"],
                properties: {
                  title: { type: "string" },
                  scenes: {
                    type: "array",
                    items: { type: "object", additionalProperties: false, required: ["line", "imagePrompt"], properties: { line: { type: "string" }, imagePrompt: { type: "string" } } },
                  },
                },
              },
            },
          },
        }),
      });
      const out = (await res.json()) as Chat;
      const choice = out.choices?.[0];
      if (choice?.message?.refusal || choice?.finish_reason === "content_filter") {
        throw new ProviderError("rejected", "The safety filter turned down this text", "openai");
      }
      try {
        const parsed = JSON.parse(choice?.message?.content ?? "") as { title?: unknown; scenes?: unknown };
        if (typeof parsed.title !== "string" || !Array.isArray(parsed.scenes)) throw new Error("shape");
        const scenes = parsed.scenes.map((s) => {
          const o = s as { line?: unknown; imagePrompt?: unknown };
          if (typeof o.line !== "string" || typeof o.imagePrompt !== "string") throw new Error("shape");
          return { line: o.line, imagePrompt: o.imagePrompt };
        });
        return { title: parsed.title, scenes };
      } catch {
        throw new ProviderError("bad_output", "The script was not in the expected form", "openai");
      }
    },
  };
}

/**
 * Raises quiet narration so its loudest sample sits just under full scale (-1.5 dB), without ever
 * clipping. Very quiet audio is raised at most four times, so silence does not become noise.
 */
export function normalisePcm(pcm: Uint8Array): Uint8Array {
  const out = new Uint8Array(pcm.length - (pcm.length % 2));
  const from = new DataView(pcm.buffer, pcm.byteOffset, out.length);
  const to = new DataView(out.buffer);
  let peak = 0;
  for (let i = 0; i < out.length; i += 2) peak = Math.max(peak, Math.abs(from.getInt16(i, true)));
  const gain = peak === 0 ? 1 : Math.min(4, Math.max(1, (0.84 * 32767) / peak));
  for (let i = 0; i < out.length; i += 2) to.setInt16(i, Math.round(from.getInt16(i, true) * gain), true);
  return out;
}

/** Raw 16-bit mono PCM to a WAV file, so the length is known exactly. */
export function pcmToWav(pcm: Uint8Array, rate: number): Uint8Array {
  const buf = new ArrayBuffer(44 + pcm.length);
  const v = new DataView(buf);
  const w = (o: number, s: string) => [...s].forEach((c, n) => v.setUint8(o + n, c.charCodeAt(0)));
  w(0, "RIFF");
  v.setUint32(4, 36 + pcm.length, true);
  w(8, "WAVEfmt ");
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);
  v.setUint16(22, 1, true);
  v.setUint32(24, rate, true);
  v.setUint32(28, rate * 2, true);
  v.setUint16(32, 2, true);
  v.setUint16(34, 16, true);
  w(36, "data");
  v.setUint32(40, pcm.length, true);
  new Uint8Array(buf).set(pcm, 44);
  return new Uint8Array(buf);
}

const PCM_RATE = 24000; // OpenAI's "pcm" format: 24 kHz, 16-bit, mono, little-endian

/** OpenAI's nearest voice to each of ours; anything else uses the configured one. */
const openaiVoices: Record<string, string> = { storyteller: "fable", reassuring: "coral", clear: "nova", deep: "onyx", playful: "shimmer" };

export function openaiVoice(f: Fetch, key: string, model: string, voice: string): VoiceMaker {
  return {
    provider: "openai",
    model,
    async speak({ text, voice: chosen }) {
      const res = await send(f, "openai", `${API}/audio/speech`, {
        method: "POST",
        headers: headers(key),
        body: JSON.stringify({
          model,
          voice: openaiVoices[chosen ?? ""] ?? voice,
          input: text,
          response_format: "pcm",
          instructions: "Narrate a short story warmly at a steady, unhurried pace. Do not add or skip words.",
        }),
      });
      const pcm = new Uint8Array(await res.arrayBuffer());
      if (pcm.length < PCM_RATE / 5) throw new ProviderError("bad_output", "The audio was empty", "openai");
      return { audio: pcmToWav(normalisePcm(pcm), PCM_RATE), mime: "audio/wav", seconds: pcm.length / 2 / PCM_RATE };
    },
  };
}

export function openaiImage(f: Fetch, key: string, model: string): ImageMaker {
  return {
    provider: "openai",
    model,
    async draw({ prompt, style }) {
      const look = lookByStyle[style.toLowerCase()] ?? style;
      const res = await send(f, "openai", `${API}/images/generations`, {
        method: "POST",
        headers: headers(key),
        // Tall picture; the video composition crops it to 9:16. Low quality keeps each picture under a cent.
        body: JSON.stringify({ model, prompt: `${prompt}. ${look}. No text, no letters.`, size: "1024x1536", quality: "low", n: 1 }),
      });
      const out = (await res.json()) as { data?: { b64_json?: string }[] };
      const b64 = out.data?.[0]?.b64_json;
      if (!b64) throw new ProviderError("bad_output", "No picture came back", "openai");
      const bytes = Uint8Array.from(Buffer.from(b64, "base64"));
      if (bytes.length < 1000) throw new ProviderError("bad_output", "The picture was empty", "openai");
      return { bytes, mime: "image/png" };
    },
  };
}

/** One narration per scene, so even word timing inside a scene is close enough; no extra service or key. */
export function evenCaptions(): Captioner {
  return {
    provider: "local",
    model: "even-timing",
    async words({ text, seconds }) {
      return evenWordTimings(text, 0, seconds);
    },
  };
}
