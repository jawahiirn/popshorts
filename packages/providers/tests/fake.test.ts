import { describe, expect, it } from "vitest";
import { ProviderError, fakeProviders, silentWav } from "../src";

describe("fake providers", () => {
  it("write one scene per request, each with a line and a picture prompt", async () => {
    const out = await fakeProviders().script.write({ topic: "a cat", kind: "comedy", style: "comic", seconds: 30, scenes: 5, wordsPerScene: 15 });
    expect(out.scenes).toHaveLength(5);
    expect(out.scenes[0].line).toContain("a cat");
    expect(out.scenes.every((s) => s.imagePrompt.startsWith("scene "))).toBe(true);
  });
  it("make silent audio of the right length", async () => {
    const v = await fakeProviders().voice.speak({ text: "one two three four five" });
    expect(v.mime).toBe("audio/wav");
    expect(v.seconds).toBeCloseTo(2, 0);
    expect(silentWav(1).byteLength).toBe(44 + 8000 * 2);
  });
  it("turn down wording that contains FAIL, like a safety filter", async () => {
    const image = fakeProviders().image;
    await expect(image.draw({ prompt: "scene 2: x", line: "Please fail here", style: "comic" })).rejects.toMatchObject({ errorClass: "rejected" });
    const ok = await image.draw({ prompt: "scene 2: x", line: "A fine line", style: "comic" });
    expect(new TextDecoder().decode(ok.bytes)).toContain("<svg");
  });
  it("inject a failure a set number of times, then work", async () => {
    const p = fakeProviders([{ kind: "voice", times: 2, errorClass: "retryable" }]);
    await expect(p.voice.speak({ text: "a" })).rejects.toBeInstanceOf(ProviderError);
    await expect(p.voice.speak({ text: "a" })).rejects.toBeInstanceOf(ProviderError);
    await expect(p.voice.speak({ text: "a" })).resolves.toBeTruthy();
  });
});
