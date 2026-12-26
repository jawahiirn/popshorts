import { describe, expect, it, vi } from "vitest";
import { ProviderError, chooseProviders, classifyStatus, geminiScript, geminiVoice, missingKeys, pcmToWav, realProviders, replicateImage } from "../src";

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
const text = (parts: unknown) => ({ candidates: [{ finishReason: "STOP", content: { parts: [{ text: JSON.stringify(parts) }] } }] });
const input = { topic: "a cat", kind: "comedy", style: "comic", seconds: 15, scenes: 2, wordsPerScene: 15 };

describe("error classes by HTTP status", () => {
  it("sorts statuses", () => {
    expect(classifyStatus(429)).toBe("retryable");
    expect(classifyStatus(503)).toBe("retryable");
    expect(classifyStatus(402)).toBe("budget");
    expect(classifyStatus(401)).toBe("config");
    expect(classifyStatus(404)).toBe("config");
  });
});

describe("gemini script", () => {
  it("sends the key in a header, never the URL, and parses the answer", async () => {
    const f = vi.fn(async () => json(text({ title: "Cat", scenes: [{ line: "A cat sat.", imagePrompt: "a cat" }, { line: "It left.", imagePrompt: "an empty mat" }] })));
    const out = await geminiScript(f as never, "SECRET", "m").write(input);
    expect(out.scenes).toHaveLength(2);
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).not.toContain("SECRET");
    expect((init.headers as Record<string, string>)["x-goog-api-key"]).toBe("SECRET");
    expect(JSON.parse(init.body as string).generationConfig.responseMimeType).toBe("application/json");
  });
  it("calls a malformed answer bad_output so the pipeline retries it with the error", async () => {
    const f = async () => json({ candidates: [{ content: { parts: [{ text: "not json" }] } }] });
    await expect(geminiScript(f as never, "k", "m").write(input)).rejects.toMatchObject({ errorClass: "bad_output" });
  });
  it("calls a blocked prompt rejected", async () => {
    const f = async () => json({ promptFeedback: { blockReason: "SAFETY" } });
    await expect(geminiScript(f as never, "k", "m").write(input)).rejects.toMatchObject({ errorClass: "rejected" });
  });
  it("maps a retired model (404) to config and rate limits to retryable, without leaking the key", async () => {
    await expect(geminiScript((async () => json({ error: "gone" }, 404)) as never, "SECRET", "m").write(input)).rejects.toMatchObject({ errorClass: "config" });
    const err = await geminiScript((async () => json({ error: "slow" }, 429)) as never, "SECRET", "m").write(input).catch((e) => e as ProviderError);
    expect(err.errorClass).toBe("retryable");
    expect(err.message).not.toContain("SECRET");
  });
  it("calls a network failure retryable", async () => {
    const f = async () => {
      throw new TypeError("fetch failed");
    };
    await expect(geminiScript(f as never, "k", "m").write(input)).rejects.toMatchObject({ errorClass: "retryable" });
  });
});

describe("gemini voice", () => {
  const pcm = (seconds: number, rate = 24000) => Buffer.alloc(seconds * rate * 2, 1).toString("base64");
  it("wraps raw PCM in a WAV and measures its length", async () => {
    const f = async () => json({ candidates: [{ content: { parts: [{ inlineData: { mimeType: "audio/L16;codec=pcm;rate=24000", data: pcm(2) } }] } }] });
    const out = await geminiVoice(f as never, "k", "m", "Kore").speak({ text: "hi" });
    expect(out.mime).toBe("audio/wav");
    expect(out.seconds).toBeCloseTo(2, 3);
    expect(new TextDecoder().decode(out.audio.slice(0, 4))).toBe("RIFF");
    expect(out.audio.length).toBe(44 + 2 * 24000 * 2);
  });
  it("rejects empty audio as bad_output", async () => {
    const f = async () => json({ candidates: [{ content: { parts: [{ text: "oops" }] } }] });
    await expect(geminiVoice(f as never, "k", "m", "Kore").speak({ text: "hi" })).rejects.toMatchObject({ errorClass: "bad_output" });
  });
  it("builds a valid header", () => {
    const w = pcmToWav(new Uint8Array(10), 8000);
    expect(new DataView(w.buffer).getUint32(24, true)).toBe(8000);
  });
});

describe("replicate image", () => {
  const png = new Uint8Array(2000).fill(7);
  const imageResponse = () => new Response(png, { headers: { "content-type": "image/png" } });
  it("returns the picture when the prediction is ready at once", async () => {
    const f = vi.fn(async (url: string) => (url.includes("/predictions") ? json({ status: "succeeded", output: ["https://cdn/x.png"] }) : imageResponse()));
    const out = await replicateImage(f as never, "T", "black-forest-labs/flux-schnell").draw({ prompt: "a cat", line: "l", style: "Comic" });
    expect(out.mime).toBe("image/png");
    expect(out.bytes.length).toBe(2000);
    const body = JSON.parse((f.mock.calls[0] as unknown as [string, RequestInit])[1].body as string);
    expect(body.input.aspect_ratio).toBe("9:16");
    expect(body.input.prompt).toContain("comic book");
  });
  it("polls until done", async () => {
    let polls = 0;
    const f = async (url: string) => {
      if (url.endsWith("/predictions")) return json({ status: "starting", urls: { get: "https://api.replicate.com/v1/predictions/1" } });
      if (url.includes("/predictions/1")) return json(++polls < 2 ? { status: "processing", urls: { get: url } } : { status: "succeeded", output: ["https://cdn/x.png"] });
      return imageResponse();
    };
    const out = await replicateImage(f as never, "T", "m", { pollMs: 1 }).draw({ prompt: "p", line: "l", style: "comic" });
    expect(out.bytes.length).toBe(2000);
    expect(polls).toBe(2);
  });
  it("calls a filtered picture rejected and other failures retryable", async () => {
    const rejected = async () => json({ status: "failed", error: "NSFW content detected" });
    await expect(replicateImage(rejected as never, "T", "m").draw({ prompt: "p", line: "l", style: "x" })).rejects.toMatchObject({ errorClass: "rejected" });
    const other = async () => json({ status: "failed", error: "out of memory" });
    await expect(replicateImage(other as never, "T", "m").draw({ prompt: "p", line: "l", style: "x" })).rejects.toMatchObject({ errorClass: "retryable" });
  });
  it("calls a bad token config", async () => {
    const f = async () => json({ detail: "unauthenticated" }, 401);
    await expect(replicateImage(f as never, "T", "m").draw({ prompt: "p", line: "l", style: "x" })).rejects.toMatchObject({ errorClass: "config" });
  });
});

describe("choosing providers", () => {
  const keys = { GEMINI_API_KEY: "a", REPLICATE_API_TOKEN: "b" };
  it("lists missing keys", () => {
    expect(missingKeys({})).toEqual(["GEMINI_API_KEY", "REPLICATE_API_TOKEN"]);
    expect(missingKeys(keys)).toEqual([]);
    expect(() => realProviders({ GEMINI_API_KEY: "a" })).toThrow(/REPLICATE_API_TOKEN/);
  });
  it("uses real providers only for a listed owner with both keys", () => {
    const env = { ...keys, REAL_PROVIDER_EMAILS: "Owner@x.com, other@x.com" };
    expect(chooseProviders(env, "owner@x.com").script.provider).toBe("google");
    expect(chooseProviders(env, "stranger@x.com").script.provider).toBe("fake");
    expect(chooseProviders({ REAL_PROVIDER_EMAILS: "owner@x.com" }, "owner@x.com").script.provider).toBe("fake");
    expect(chooseProviders(keys, "owner@x.com").script.provider).toBe("fake");
  });
});
