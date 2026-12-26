import { describe, expect, it } from "vitest";
import { fixtureScenes } from "../src/fixtures";
import { VIDEO_FPS, totalFrames } from "../src/StoryVideo";

describe("fixtureScenes", () => {
  it("makes a story of the length asked for", () => {
    const scenes = fixtureScenes(60);
    expect(scenes).toHaveLength(10);
    expect(totalFrames(scenes)).toBe(60 * VIDEO_FPS);
  });
});
