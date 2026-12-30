import { describe, expect, it, vi } from "vitest";
import { ProviderError, chooseProviders, classifyStatus, elevenlabsVoice, missingKeys, openaiImage, openaiScript, openaiVoice, normalisePcm, pcmToWav, realProviders, wordsFromAlignment } from "../src";

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
const chat = (content: unknown) => ({ choices: [{ finish_reason: "stop", message: { content: JSON.stringify(content) } }] });
const input = { topic: "a cat", kind: "comedy", style: "comic", seconds: 15, scenes: 2, wordsPerScene: 15 };
const two = { title: "Cat", scenes: [{ line: "A cat sat.", imagePrompt: "a cat" }, { line: "It left.", imagePrompt: "an empty mat" }] };

describe("error classes by HTTP status", () => {
  it("sorts statuses", () => {
    expect(classifyStatus(429)).toBe("retryable");
    expect(classifyStatus(503)).toBe("retryable");
    expect(classifyStatus(402)).toBe("budget");
    expect(classifyStatus(401)).toBe("config");
    expect(classifyStatus(404)).toBe("config");
  });
});

describe("openai script", () => {
  it("sends the key as a bearer header, asks for a strict JSON schema and parses the answer", async () => {
    const f = vi.fn(async () => json(chat(two)));
    const out = await openaiScript(f as never, "SECRET", "gpt-6.1-terra").write(input);
    expect(out.scenes).toHaveLength(2);
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://api.openai.com/v1/chat/completions");
    expect(url).not.toContain("SECRET");
    expect((init.headers as Record<string, string>).authorization).toBe("Bearer SECRET");
    const body = JSON.parse(init.body as string);
    expect(body.model).toBe("gpt-6.1-terra");
    expect(body.response_format.type).toBe("json_schema");
    expect(body.response_format.json_schema.strict).toBe(true);
    expect(body.messages[0].content).toContain("Exactly 2 scenes");
  });
  it("calls a malformed answer bad_output so the pipeline retries it", async () => {
    const f = async () => json({ choices: [{ message: { content: "not json" } }] });
    await expect(openaiScript(f as never, "k", "m").write(input)).rejects.toMatchObject({ errorClass: "bad_output" });
    const wrong = async () => json(chat({ title: "x", scenes: [{ line: 1 }] }));
    await expect(openaiScript(wrong as never, "k", "m").write(input)).rejects.toMatchObject({ errorClass: "bad_output" });
  });
  it("calls a refusal or content filter rejected", async () => {
    const refusal = async () => json({ choices: [{ message: { content: null, refusal: "I can't help with that" } }] });
    await expect(openaiScript(refusal as never, "k", "m").write(input)).rejects.toMatchObject({ errorClass: "rejected" });
    const filtered = async () => json({ choices: [{ finish_reason: "content_filter", message: { content: "" } }] });
    await expect(openaiScript(filtered as never, "k", "m").write(input)).rejects.toMatchObject({ errorClass: "rejected" });
  });
  it("maps a retired model (404) to config and rate limits to retryable, without leaking the key", async () => {
    await expect(openaiScript((async () => json({ error: "gone" }, 404)) as never, "SECRET", "m").write(input)).rejects.toMatchObject({ errorClass: "config" });
    const err = await openaiScript((async () => json({ error: "slow" }, 429)) as never, "SECRET", "m").write(input).catch((e) => e as ProviderError);
    expect(err.errorClass).toBe("retryable");
    expect(err.message).not.toContain("SECRET");
  });
  it("calls a network failure retryable and a spend limit budget", async () => {
    const down = async () => {
      throw new TypeError("fetch failed");
    };
    await expect(openaiScript(down as never, "k", "m").write(input)).rejects.toMatchObject({ errorClass: "retryable" });
    const quota = async () => json({ error: { code: "insufficient_quota" } }, 402);
    await expect(openaiScript(quota as never, "k", "m").write(input)).rejects.toMatchObject({ errorClass: "budget" });
  });
});

describe("openai voice", () => {
  const pcm = (seconds: number) => new Uint8Array(seconds * 24000 * 2).fill(1);
  it("asks for raw PCM, wraps it in a WAV and measures its length", async () => {
    const f = vi.fn(async () => new Response(pcm(2)));
    const out = await openaiVoice(f as never, "k", "gpt-4o-mini-tts", "coral").speak({ text: "hi there" });
    expect(out.mime).toBe("audio/wav");
    expect(out.seconds).toBeCloseTo(2, 3);
    expect(new TextDecoder().decode(out.audio.slice(0, 4))).toBe("RIFF");
    expect(out.audio.length).toBe(44 + 2 * 24000 * 2);
    const body = JSON.parse((f.mock.calls[0] as unknown as [string, RequestInit])[1].body as string);
    expect(body).toMatchObject({ model: "gpt-4o-mini-tts", voice: "coral", input: "hi there", response_format: "pcm" });
  });
  it("rejects empty audio as bad_output", async () => {
    const f = async () => new Response(new Uint8Array(10));
    await expect(openaiVoice(f as never, "k", "m", "coral").speak({ text: "hi" })).rejects.toMatchObject({ errorClass: "bad_output" });
  });
  it("builds a valid header", () => {
    const w = pcmToWav(new Uint8Array(10), 8000);
    expect(new DataView(w.buffer).getUint32(24, true)).toBe(8000);
  });
});

describe("openai image", () => {
  const png = Buffer.from(new Uint8Array(2000).fill(7)).toString("base64");
  it("asks for a tall low-quality picture in the chosen style and decodes the answer", async () => {
    const f = vi.fn(async () => json({ data: [{ b64_json: png }] }));
    const out = await openaiImage(f as never, "k", "gpt-image-2.6-flare").draw({ prompt: "a cat", line: "l", style: "Comic" });
    expect(out.mime).toBe("image/png");
    expect(out.bytes.length).toBe(2000);
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://api.openai.com/v1/images/generations");
    const body = JSON.parse(init.body as string);
    expect(body).toMatchObject({ model: "gpt-image-2.6-flare", size: "1024x1536", quality: "low", n: 1 });
    expect(body.prompt).toContain("comic book");
  });
  it("calls a moderation block rejected, so the user can edit the wording", async () => {
    const f = async () => json({ error: { code: "moderation_blocked", message: "Your request was rejected by the safety system." } }, 400);
    await expect(openaiImage(f as never, "k", "m").draw({ prompt: "p", line: "l", style: "x" })).rejects.toMatchObject({ errorClass: "rejected" });
  });
  it("calls other 400s config, a bad key config, and an empty answer bad_output", async () => {
    await expect(openaiImage((async () => json({ error: { message: "Unknown parameter" } }, 400)) as never, "k", "m").draw({ prompt: "p", line: "l", style: "x" })).rejects.toMatchObject({ errorClass: "config" });
    await expect(openaiImage((async () => json({}, 401)) as never, "k", "m").draw({ prompt: "p", line: "l", style: "x" })).rejects.toMatchObject({ errorClass: "config" });
    await expect(openaiImage((async () => json({ data: [] })) as never, "k", "m").draw({ prompt: "p", line: "l", style: "x" })).rejects.toMatchObject({ errorClass: "bad_output" });
  });
});

describe("choosing providers", () => {
  const key = { OPENAI_API_KEY: "a" };
  it("lists the missing key", () => {
    expect(missingKeys({})).toEqual(["OPENAI_API_KEY"]);
    expect(missingKeys(key)).toEqual([]);
    expect(() => realProviders({})).toThrow(/OPENAI_API_KEY/);
  });
  it("uses the default models, and lets environment variables override them", () => {
    const p = realProviders(key);
    expect([p.script.model, p.voice.model, p.image.model]).toEqual(["gpt-6-luna", "gpt-4o-mini-tts", "gpt-image-2.6-flare"]);
    expect(realProviders({ ...key, OPENAI_IMAGE_MODEL: "gpt-image-2.6-sunburst" }).image.model).toBe("gpt-image-2.6-sunburst");
  });
  it("uses real providers only for a listed owner with the key", () => {
    const env = { ...key, REAL_PROVIDER_EMAILS: "Owner@x.com, other@x.com" };
    expect(chooseProviders(env, "owner@x.com").script.provider).toBe("openai");
    expect(chooseProviders(env, "stranger@x.com").script.provider).toBe("fake");
    expect(chooseProviders({ REAL_PROVIDER_EMAILS: "owner@x.com" }, "owner@x.com").script.provider).toBe("fake");
    expect(chooseProviders(key, "owner@x.com").script.provider).toBe("fake");
  });
});

describe("elevenlabs voice", () => {
  const chars = [..."Hi there"];
  const alignment = {
    characters: chars,
    character_start_times_seconds: chars.map((_, i) => i * 0.1),
    character_end_times_seconds: chars.map((_, i) => i * 0.1 + 0.1),
  };
  const body = (seconds: number) => ({ audio_base64: Buffer.alloc(seconds * 24000 * 2, 1).toString("base64"), alignment });
  it("asks for 24 kHz PCM with timestamps, sends the key in a header, and returns WAV plus word timings", async () => {
    const f = vi.fn(async () => json(body(2)));
    const out = await elevenlabsVoice(f as never, "SECRET", "eleven_multilingual_v2", "voice1").speak({ text: "Hi there" });
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://api.elevenlabs.io/v1/text-to-speech/voice1/with-timestamps?output_format=pcm_24000");
    expect(url).not.toContain("SECRET");
    expect((init.headers as Record<string, string>)["xi-api-key"]).toBe("SECRET");
    expect(JSON.parse(init.body as string)).toEqual({ text: "Hi there", model_id: "eleven_multilingual_v2" });
    expect(out.seconds).toBeCloseTo(2, 3);
    expect(out.mime).toBe("audio/wav");
    expect(out.words?.map((w) => w.text)).toEqual(["Hi", "there"]);
  });
  it("turns per-character times into per-word times", () => {
    const w = wordsFromAlignment(alignment, 10);
    expect(w).toHaveLength(2);
    expect(w[0]).toMatchObject({ text: "Hi", start: 0 });
    expect(w[0].end).toBeCloseTo(0.2, 5);
    expect(w[1].start).toBeCloseTo(0.3, 5);
    expect(w[1].end).toBeCloseTo(0.8, 5);
  });
  it("clamps times to the audio length and ignores broken alignment", () => {
    expect(wordsFromAlignment(alignment, 0.5).every((x) => x.end <= 0.5)).toBe(true);
    expect(wordsFromAlignment(null, 1)).toEqual([]);
    expect(wordsFromAlignment({ characters: ["a"], character_start_times_seconds: [], character_end_times_seconds: [] }, 1)).toEqual([]);
    expect(wordsFromAlignment({ characters: ["a", "b"], character_start_times_seconds: [1, 0], character_end_times_seconds: [2, 0.5] }, 5).length).toBe(1);
  });
  it("still works, without words, when alignment is missing", async () => {
    const f = async () => json({ audio_base64: body(1).audio_base64 });
    const out = await elevenlabsVoice(f as never, "k", "m", "v").speak({ text: "x" });
    expect(out.words).toBeUndefined();
  });
  it("sorts failures: bad key config, out of credit budget, empty audio bad_output", async () => {
    await expect(elevenlabsVoice((async () => json({ detail: { status: "invalid_api_key" } }, 401)) as never, "k", "m", "v").speak({ text: "x" })).rejects.toMatchObject({ errorClass: "config" });
    await expect(elevenlabsVoice((async () => json({ detail: { status: "quota_exceeded" } }, 401)) as never, "k", "m", "v").speak({ text: "x" })).rejects.toMatchObject({ errorClass: "budget" });
    await expect(elevenlabsVoice((async () => json({ audio_base64: "" })) as never, "k", "m", "v").speak({ text: "x" })).rejects.toMatchObject({ errorClass: "bad_output" });
  });
  it("is used for the voice only when its key is set", () => {
    expect(realProviders({ OPENAI_API_KEY: "a" }).voice.provider).toBe("openai");
    expect(realProviders({ OPENAI_API_KEY: "a", ELEVENLABS_API_KEY: "b" }).voice.provider).toBe("elevenlabs");
  });
});

describe("drawing styles", () => {
  const png = Buffer.from(new Uint8Array(2000).fill(7)).toString("base64");
  it("describes every style the create form offers, instead of passing its id through", async () => {
    for (const style of ["realistic", "cartoon", "watercolour", "comic", "poster"]) {
      const f = vi.fn(async () => json({ data: [{ b64_json: png }] }));
      await openaiImage(f as never, "k", "m").draw({ prompt: "a cat", line: "l", style });
      const body = JSON.parse((f.mock.calls[0] as unknown as [string, RequestInit])[1].body as string);
      expect(body.prompt).not.toContain(`a cat. ${style}. `);
    }
  });
});

describe("narration loudness", () => {
  const pcm = (...samples: number[]) => new Uint8Array(new Int16Array(samples).buffer);
  const read = (b: Uint8Array) => [...new Int16Array(b.buffer)];
  it("raises quiet audio to just under full scale", () => {
    expect(Math.max(...read(normalisePcm(pcm(0, 8000, -16000))))).toBeCloseTo(13762, -1);
    expect(Math.min(...read(normalisePcm(pcm(0, 8000, -16000))))).toBeCloseTo(-27525, -1);
  });
  it("never lowers, never clips, and does not turn silence into noise", () => {
    expect(read(normalisePcm(pcm(32000, -32768)))).toEqual([32000, -32768]);
    expect(read(normalisePcm(pcm(0, 0)))).toEqual([0, 0]);
    expect(read(normalisePcm(pcm(10, -10)))).toEqual([40, -40]);
  });
});

describe("voice and language choices", () => {
  it("reads with the chosen voice, and with the configured one for older videos", async () => {
    const urls: string[] = [];
    const f = (async (url: string) => {
      urls.push(url);
      return json({ audio_base64: Buffer.alloc(48000).toString("base64") });
    }) as never;
    const voice = elevenlabsVoice(f, "k", "m", "configured");
    await voice.speak({ text: "Hi", voice: "storyteller" });
    await voice.speak({ text: "Hi", voice: "default" });
    expect(urls[0]).toContain("/JBFqnCBsd6RMkjVDRZzb/");
    expect(urls[1]).toContain("/configured/");
  });
  it("asks for the story in the chosen language and the pictures in English", async () => {
    let sent = "";
    const f = (async (_url: string, init: { body: string }) => {
      sent = init.body;
      return json({ choices: [{ message: { content: JSON.stringify({ title: "t", scenes: [] }) } }] });
    }) as never;
    await openaiScript(f, "k", "m").write({ topic: "x", kind: "comedy", style: "comic", seconds: 15, scenes: 3, wordsPerScene: 12, language: "Arabic" });
    expect(JSON.parse(sent).messages[0].content).toMatch(/every \\?"line\\?" in Arabic.*"imagePrompt" in English/);
  });
});
