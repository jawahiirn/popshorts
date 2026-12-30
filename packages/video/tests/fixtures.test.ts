import { describe, expect, it } from "vitest";
import { fixtureScenes } from "../src/fixtures";
import { VIDEO_FPS, isRightToLeft, totalFrames } from "../src/StoryVideo";

describe("fixtureScenes", () => {
  it("makes a story of the length asked for", () => {
    const scenes = fixtureScenes(60);
    expect(scenes).toHaveLength(10);
    expect(totalFrames(scenes)).toBe(60 * VIDEO_FPS);
  });
});

describe("caption direction", () => {
  const words = (...t: string[]) => t.map((text) => ({ text, start: 0, end: 1 }));
  it("is right to left for Arabic only", () => {
    expect(isRightToLeft(words("مرحبا", "بكم"))).toBe(true);
    expect(isRightToLeft(words("नमस्ते"))).toBe(false);
    expect(isRightToLeft(words("Hello"))).toBe(false);
  });
});
