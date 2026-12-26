import { describe, expect, it } from "vitest";
import { activeWord, chunkAt, chunkWords, evenWordTimings } from "../src";

describe("captions", () => {
  const words = evenWordTimings("Every night, old Amaro wrote one letter and gave it to the sea.", 0, 6);
  const chunks = chunkWords(words);
  it("spreads words in order over the span", () => {
    expect(words).toHaveLength(13);
    expect(words.at(-1)!.end).toBeCloseTo(6);
  });
  it("shows three at a time and finds the spoken word", () => {
    expect(chunks.map((c) => c.words.length)).toEqual([3, 3, 3, 3, 1]);
    const c = chunkAt(chunks, 0.1)!;
    expect(activeWord(c, 0.01)).toBe(0);
    expect(chunkAt(chunks, 100)).toBeUndefined();
    expect(chunkWords(evenWordTimings("", 0, 3))).toEqual([]);
  });
});
