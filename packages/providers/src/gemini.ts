import { evenWordTimings } from "@popshorts/core";
import { send } from "./http";
import type { Fetch } from "./http";
import { ProviderError } from "./types";
import type { Captioner, ScriptWriter, VoiceMaker } from "./types";

const BASE = "https://generativelanguage.googleapis.com/v1beta/models";

interface GeminiAnswer {
  promptFeedback?: { blockReason?: string };
  candidates?: { finishReason?: string; content?: { parts?: { text?: string; inlineData?: { data: string; mimeType?: string } }[] } }[];
}

async function generate(f: Fetch, key: string, model: string, body: unknown): Promise<GeminiAnswer> {
  const res = await send(f, "google", `${BASE}/${model}:generateContent`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-goog-api-key": key },
    body: JSON.stringify(body),
  });
  const out = (await res.json()) as GeminiAnswer;
  const reason = out.promptFeedback?.blockReason;
  if (reason) throw new ProviderError("rejected", `The safety filter turned down this text (${reason})`, "google");
  const finish = out.candidates?.[0]?.finishReason;
  if (finish === "SAFETY" || finish === "PROHIBITED_CONTENT") throw new ProviderError("rejected", "The safety filter turned down this text", "google");
  return out;
}

export function geminiScript(f: Fetch, key: string, model: string): ScriptWriter {
  return {
    provider: "google",
    model,
    async write(i) {
      const prompt = [
        `Write a ${i.seconds}-second narrated short video about: ${i.topic}`,
        `Kind: ${i.kind}. Visual style: ${i.style}.`,
        `Exactly ${i.scenes} scenes. Each scene's "line" is what the narrator says: about ${i.wordsPerScene} words, plain spoken English, no stage directions.`,
        `Each scene's "imagePrompt" describes one picture for that line in a single sentence, with no text or captions in the picture and no real people's names.`,
        `Give the video a short "title".`,
      ].join("\n");
      const out = await generate(f, key, model, {
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          responseMimeType: "application/json",
          responseSchema: {
            type: "OBJECT",
            properties: {
              title: { type: "STRING" },
              scenes: { type: "ARRAY", items: { type: "OBJECT", properties: { line: { type: "STRING" }, imagePrompt: { type: "STRING" } }, required: ["line", "imagePrompt"] } },
            },
            required: ["title", "scenes"],
          },
        },
      });
      const text = out.candidates?.[0]?.content?.parts?.[0]?.text;
      try {
        const parsed = JSON.parse(text ?? "") as { title?: unknown; scenes?: unknown };
        if (typeof parsed.title !== "string" || !Array.isArray(parsed.scenes)) throw new Error("shape");
        const scenes = parsed.scenes.map((s) => {
          const o = s as { line?: unknown; imagePrompt?: unknown };
          if (typeof o.line !== "string" || typeof o.imagePrompt !== "string") throw new Error("shape");
          return { line: o.line, imagePrompt: o.imagePrompt };
        });
        return { title: parsed.title, scenes };
      } catch {
        throw new ProviderError("bad_output", "The script was not in the expected form", "google");
      }
    },
  };
}

/** Gemini speech comes back as raw 16-bit mono PCM; wrap it in a WAV header and work out its length. */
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

export function geminiVoice(f: Fetch, key: string, model: string, voice: string): VoiceMaker {
  return {
    provider: "google",
    model,
    async speak({ text }) {
      const out = await generate(f, key, model, {
        contents: [{ parts: [{ text }] }],
        generationConfig: {
          responseModalities: ["AUDIO"],
          speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } } },
        },
      });
      const part = out.candidates?.[0]?.content?.parts?.find((p) => p.inlineData);
      if (!part?.inlineData) throw new ProviderError("bad_output", "No audio came back", "google");
      const rate = Number(/rate=(\d+)/.exec(part.inlineData.mimeType ?? "")?.[1]) || 24000;
      const pcm = Uint8Array.from(Buffer.from(part.inlineData.data, "base64"));
      if (pcm.length < rate / 5) throw new ProviderError("bad_output", "The audio was empty", "google");
      return { audio: pcmToWav(pcm, rate), mime: "audio/wav", seconds: pcm.length / 2 / rate };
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
