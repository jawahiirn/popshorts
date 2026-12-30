import { describe, expect, it } from "vitest";
import { musicWav } from "../src/music";

const samples = (wav: Uint8Array) => new Int16Array(wav.buffer.slice(wav.byteOffset + 44, wav.byteOffset + wav.byteLength));

describe("background music", () => {
  it.each(["calm", "bright", "tense"] as const)("%s is the asked length, audible, never clipped and fades out", (mood) => {
    const s = samples(musicWav(mood, 6));
    expect(s.length).toBe(6 * 22050);
    const peak = s.reduce((max, v) => Math.max(max, Math.abs(v)), 0);
    expect(peak).toBeGreaterThan(10_000);
    expect(peak).toBeLessThan(24_000);
    expect(s[0]).toBe(0);
    expect(s[s.length - 1]).toBe(0);
  });
});
