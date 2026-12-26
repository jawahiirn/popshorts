import { send, sleep } from "./http";
import type { Fetch } from "./http";
import { ProviderError } from "./types";
import type { ImageMaker } from "./types";

const API = "https://api.replicate.com/v1";

const lookByStyle: Record<string, string> = {
  realistic: "photorealistic, natural light, cinematic",
  cartoon: "bright cartoon illustration, bold outlines",
  watercolour: "soft watercolour painting, paper texture",
  comic: "comic book panel, inked lines, halftone",
  "crime poster": "vintage crime poster, high contrast, limited palette",
};

interface Prediction {
  status: "starting" | "processing" | "succeeded" | "failed" | "canceled";
  output?: string[] | string | null;
  error?: string | null;
  urls?: { get: string };
}

export function replicateImage(f: Fetch, token: string, model: string, opts: { pollMs?: number; maxPolls?: number } = {}): ImageMaker {
  const auth = { authorization: `Bearer ${token}`, "content-type": "application/json" };
  const pollMs = opts.pollMs ?? 1500;
  const maxPolls = opts.maxPolls ?? 60;
  return {
    provider: "replicate",
    model,
    async draw({ prompt, style }) {
      const look = lookByStyle[style.toLowerCase()] ?? style;
      const res = await send(f, "replicate", `${API}/models/${model}/predictions`, {
        method: "POST",
        headers: { ...auth, Prefer: "wait=30" },
        body: JSON.stringify({ input: { prompt: `${prompt}. ${look}. No text, no letters.`, aspect_ratio: "9:16", num_outputs: 1, output_format: "png" } }),
      });
      let p = (await res.json()) as Prediction;
      for (let n = 0; (p.status === "starting" || p.status === "processing") && n < maxPolls; n++) {
        if (!p.urls?.get) break;
        await sleep(pollMs);
        p = (await (await send(f, "replicate", p.urls.get, { headers: auth })).json()) as Prediction;
      }
      if (p.status === "failed" || p.status === "canceled") {
        const why = p.error ?? "";
        const filtered = /nsfw|safety|flagged|sensitive/i.test(why);
        throw new ProviderError(filtered ? "rejected" : "retryable", filtered ? "The safety filter turned down this picture" : `Picture failed: ${why.slice(0, 200)}`, "replicate");
      }
      if (p.status !== "succeeded") throw new ProviderError("retryable", "The picture took too long", "replicate");
      const url = Array.isArray(p.output) ? p.output[0] : p.output;
      if (!url) throw new ProviderError("bad_output", "No picture came back", "replicate");
      const img = await send(f, "replicate", url, {});
      const bytes = new Uint8Array(await img.arrayBuffer());
      if (bytes.length < 1000) throw new ProviderError("bad_output", "The picture was empty", "replicate");
      return { bytes, mime: img.headers.get("content-type")?.split(";")[0] || "image/png" };
    },
  };
}
