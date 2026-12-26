export interface CaptionWord {
  text: string;
  start: number; // seconds from the start of the video
  end: number;
}

export interface CaptionChunk {
  words: CaptionWord[];
  start: number;
  end: number;
}

/** Groups words into chunks of at most `size` (three by default) for on-screen captions. */
export function chunkWords(words: CaptionWord[], size = 3): CaptionChunk[] {
  const chunks: CaptionChunk[] = [];
  for (let i = 0; i < words.length; i += size) {
    const group = words.slice(i, i + size);
    chunks.push({ words: group, start: group[0].start, end: group[group.length - 1].end });
  }
  return chunks;
}

/** The chunk on screen at time `t`: it stays up until the next one starts. */
export function chunkAt(chunks: CaptionChunk[], t: number): CaptionChunk | undefined {
  let current: CaptionChunk | undefined;
  for (const c of chunks) {
    if (c.start <= t) current = c;
  }
  return current && t < current.end + 0.4 ? current : undefined;
}

/** Index of the word being spoken at `t` within a chunk, or -1 before the first word. */
export function activeWord(chunk: CaptionChunk, t: number): number {
  let idx = -1;
  chunk.words.forEach((w, i) => {
    if (w.start <= t) idx = i;
  });
  return idx;
}

/**
 * Spreads a line's words over its time span by length. Used when no audio timings exist
 * (sample videos, fake providers); real videos use the timings from the captions step.
 */
export function evenWordTimings(line: string, startSec: number, durationSec: number): CaptionWord[] {
  const texts = line.split(/\s+/).filter(Boolean);
  const total = texts.reduce((n, w) => n + w.length + 1, 0);
  let at = startSec;
  return texts.map((text) => {
    const span = ((text.length + 1) / total) * durationSec;
    const word = { text, start: at, end: at + span };
    at += span;
    return word;
  });
}
