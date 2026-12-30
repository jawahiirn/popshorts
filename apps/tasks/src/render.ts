import os from "node:os";
import path from "node:path";
import { readFile, rm } from "node:fs/promises";
import { bundle } from "@remotion/bundler";
import { ensureBrowser, renderMedia, selectComposition } from "@remotion/renderer";
import type { Renderer } from "@popshorts/pipeline";

// Bundling takes about 11 s, so a container that renders twice does it once.
let bundled: Promise<string> | undefined;
function serveUrl(): Promise<string> {
  bundled ??= bundle({ entryPoint: path.join(process.cwd(), "remotion-src", "remotion-entry.tsx") });
  return bundled;
}

/** Renders scenes to an H.264 MP4, 1080x1920 at 30 fps, with Remotion inside the task. */
export async function renderStory(story: Parameters<Renderer["render"]>[0], onProgress?: (percent: number) => void): Promise<Uint8Array> {
  await ensureBrowser();
  const url = await serveUrl();
  const inputProps = { ...story };
  const composition = await selectComposition({ serveUrl: url, id: "StoryVideo", inputProps });
  const output = path.join(os.tmpdir(), `story-${Date.now()}-${Math.random().toString(36).slice(2)}.mp4`);
  let last = -1;
  await renderMedia({
    composition,
    serveUrl: url,
    codec: "h264",
    outputLocation: output,
    inputProps,
    onProgress: ({ progress }) => {
      const pct = Math.floor(progress * 10) * 10;
      if (pct !== last) {
        last = pct;
        onProgress?.(pct);
      }
    },
  });
  try {
    return new Uint8Array(await readFile(output));
  } finally {
    await rm(output, { force: true });
  }
}
