import { describe, expect, it } from "vitest";
import { activeWord, chunkAt, chunkWords, evenWordTimings } from "../src/captions";

const line = "Every night, old Amaro wrote one letter and gave it to the sea.";

describe("captions", () => {
  const words = evenWordTimings(line, 0, 6);
  const chunks = chunkWords(words);

  it("spreads words over the whole span, in order", () => {
    expect(words).toHaveLength(13);
    expect(words[0].start).toBe(0);
    expect(words.at(-1)!.end).toBeCloseTo(6);
    for (let i = 1; i < words.length; i++) expect(words[i].start).toBeCloseTo(words[i - 1].end);
  });

  it("shows three words at a time", () => {
    expect(chunks.map((c) => c.words.length)).toEqual([3, 3, 3, 3, 1]);
    expect(chunks[0].words.map((w) => w.text).join(" ")).toBe("Every night, old");
  });

  it("finds the chunk and the spoken word at a time", () => {
    const c = chunkAt(chunks, 0.1)!;
    expect(c).toBe(chunks[0]);
    expect(activeWord(c, 0.01)).toBe(0);
    expect(activeWord(c, c.end - 0.01)).toBe(2);
    expect(chunkAt(chunks, 100)).toBeUndefined();
  });

  it("handles an empty line", () => {
    expect(chunkWords(evenWordTimings("", 0, 3))).toEqual([]);
  });
});

import { fixtureScenes } from "../src/fixtures";
import { VIDEO_FPS, totalFrames } from "../src/StoryVideo";

describe("fixtureScenes", () => {
  it("makes a story of the length asked for", () => {
    const scenes = fixtureScenes(60);
    expect(scenes).toHaveLength(10);
    expect(totalFrames(scenes)).toBe(60 * VIDEO_FPS);
  });
});
