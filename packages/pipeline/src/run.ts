import { backoffMs, isCaptionLook, isLanguage, isMusicMood, languageNames, runnable, sceneCountFor, shouldRetry, videoStatus, wordBudget } from "@popshorts/core";
import type { ErrorClass, StepKind, StepState, VideoStatus } from "@popshorts/core";
import { scenes, steps, videos } from "@popshorts/db";
import { ProviderError } from "@popshorts/providers";
import { and, asc, eq } from "drizzle-orm";
import { settle } from "./credits";
import { revertEdit } from "./edit";
import { musicWav } from "./music";
import type { PipelineDeps, RenderScene } from "./types";

type StepRow = typeof steps.$inferSelect;

const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/** Keep messages short and free of anything that looks like a key. */
export function scrub(message: string): string {
  return message.replace(/[A-Za-z0-9_\-+/=]{32,}/g, "[removed]").slice(0, 300);
}

export function toProviderError(e: unknown): ProviderError {
  if (e instanceof ProviderError) return e;
  // Unknown failures are treated as transient, so a retry gets a chance.
  return new ProviderError("retryable", e instanceof Error ? e.message : "Unknown error");
}

/**
 * Runs every step that can run, in dependency order, until nothing more can. Steps that already
 * succeeded are never run again. A failed step stops what depends on it; the rest carries on.
 * Safe to run twice for the same video. Returns the video's status afterwards.
 */
export async function runPipeline(deps: PipelineDeps, videoId: string): Promise<VideoStatus> {
  const { db } = deps;
  const log = deps.log ?? (() => {});
  const [video] = await db.select().from(videos).where(eq(videos.id, videoId));
  if (!video) throw new Error("No such video");
  const sceneCount = sceneCountFor[video.seconds as 15 | 30 | 60];

  // A crashed earlier run may have left steps marked running; they start again.
  await db.update(steps).set({ status: "waiting" }).where(and(eq(steps.videoId, videoId), eq(steps.status, "running")));

  const limit = deps.concurrency ?? 3;
  const started = new Set<string>();
  for (;;) {
    // Deleting a video stops it: no more paid steps for something nobody will see.
    const [still] = await db.select({ id: videos.id }).from(videos).where(eq(videos.id, videoId));
    if (!still) return "failed";
    const rows = await db.select().from(steps).where(eq(steps.videoId, videoId));
    const state: (StepState & { row: StepRow })[] = rows.map((row) => ({ kind: row.kind, scene: row.scene, status: row.status, row }));
    const ready = runnable(state, sceneCount).filter((s) => !started.has(s.row.id));
    if (ready.length === 0) break;
    ready.forEach((s) => started.add(s.row.id));
    const queue = [...ready];
    await Promise.all(
      Array.from({ length: Math.min(limit, queue.length) }, async () => {
        for (let s = queue.shift(); s; s = queue.shift()) await execute(deps, video.id, s.row, log);
      }),
    );
  }

  const finalRows = await db.select().from(steps).where(eq(steps.videoId, videoId));
  const status = videoStatus(finalRows.map((r) => ({ kind: r.kind, scene: r.scene, status: r.status })));
  // A failed scene change never costs the finished video.
  if (status === "failed") {
    const bad = finalRows.find((r) => r.status === "failed");
    const why = bad?.errorClass === "rejected" ? "The safety filter turned down the change." : "The change did not work.";
    if (await revertEdit(db, videoId, `${why} Your video is as it was, and nothing was charged.`)) {
      log("change undone", { videoId });
      return "ready";
    }
  }
  await db.update(videos).set({ status, updatedAt: new Date(), ...(status === "ready" ? { edit: null } : {}) }).where(eq(videos.id, videoId));
  if (status === "failed") await settle(db, videoId);
  log("pipeline finished", { videoId, status });
  return status;
}

async function execute(deps: PipelineDeps, videoId: string, row: StepRow, log: NonNullable<PipelineDeps["log"]>) {
  const { db } = deps;
  const sleep = deps.sleep ?? wait;
  let used = 0;
  for (;;) {
    used++;
    await db
      .update(steps)
      .set({ status: "running", attempts: row.attempts + used, startedAt: new Date(), finishedAt: null, errorClass: null, errorMessage: null })
      .where(eq(steps.id, row.id));
    try {
      const who = await handle(deps, videoId, row.kind, row.scene);
      await db.update(steps).set({ status: "succeeded", finishedAt: new Date(), provider: who.provider, model: who.model }).where(eq(steps.id, row.id));
      log("step succeeded", { kind: row.kind, scene: row.scene });
      return;
    } catch (e) {
      const err = toProviderError(e);
      if (shouldRetry(row.kind, err.errorClass as ErrorClass, used)) {
        log("step will retry", { kind: row.kind, scene: row.scene, errorClass: err.errorClass, used });
        await sleep(backoffMs(row.kind, used));
        continue;
      }
      await db
        .update(steps)
        .set({ status: "failed", finishedAt: new Date(), errorClass: err.errorClass, errorMessage: scrub(err.message), provider: err.provider ?? null })
        .where(eq(steps.id, row.id));
      log("step failed", { kind: row.kind, scene: row.scene, errorClass: err.errorClass });
      return;
    }
  }
}

/** A scene change writes new files, so the old ones are still there if it has to be undone. */
const fileTag = (video: typeof videos.$inferSelect) => (video.edit ? `-${video.edit.id.slice(0, 8)}` : "");

async function handle(deps: PipelineDeps, videoId: string, kind: StepKind, sceneNo: number | null): Promise<{ provider: string; model: string }> {
  const { db, storage, providers } = deps;
  const [video] = await db.select().from(videos).where(eq(videos.id, videoId));
  const sceneRow = async () => {
    const [s] = await db.select().from(scenes).where(and(eq(scenes.videoId, videoId), eq(scenes.index, sceneNo!)));
    if (!s) throw new ProviderError("config", `Scene ${sceneNo} does not exist`);
    return s;
  };

  switch (kind) {
    case "script": {
      const count = sceneCountFor[video.seconds as 15 | 30 | 60];
      const out = await providers.script.write({
        topic: video.topic, kind: video.kind, style: video.style, seconds: video.seconds, scenes: count,
        wordsPerScene: wordBudget(video.seconds / count, video.language),
        language: languageNames[isLanguage(video.language) ? video.language : "en"],
      });
      if (out.scenes.length !== count || out.scenes.some((s) => !s.line.trim())) {
        throw new ProviderError("bad_output", `Expected ${count} scenes with text`, providers.script.provider);
      }
      await db.delete(scenes).where(eq(scenes.videoId, videoId));
      await db.insert(scenes).values(out.scenes.map((s, i) => ({ videoId, index: i + 1, line: s.line.trim(), imagePrompt: s.imagePrompt })));
      await db.update(videos).set({ title: out.title.slice(0, 80) }).where(eq(videos.id, videoId));
      return providers.script;
    }
    case "voice": {
      const s = await sceneRow();
      const out = await providers.voice.speak({ text: s.line, voice: video.voice });
      const key = `videos/${videoId}/scene-${s.index}${fileTag(video)}.wav`;
      await storage.put(key, out.audio, out.mime);
      const words = out.words?.length ? out.words : null; // real timings replace any earlier even ones
      await db.update(scenes).set({ audioKey: key, seconds: out.seconds, words }).where(eq(scenes.id, s.id));
      return providers.voice;
    }
    case "image": {
      const s = await sceneRow();
      const out = await providers.image.draw({ prompt: s.imagePrompt ?? s.line, line: s.line, style: video.style });
      const ext = out.mime === "image/svg+xml" ? "svg" : out.mime === "image/png" ? "png" : "jpg";
      const key = `videos/${videoId}/scene-${s.index}${fileTag(video)}.${ext}`;
      await storage.put(key, out.bytes, out.mime);
      await db.update(scenes).set({ imageKey: key, imageMime: out.mime }).where(eq(scenes.id, s.id));
      return providers.image;
    }
    case "captions": {
      const s = await sceneRow();
      if (s.seconds == null) throw new ProviderError("config", "Captions need the voice first");
      if (s.words?.length) return providers.voice; // the voice already gave word timings
      const words = await providers.captions.words({ text: s.line, seconds: s.seconds });
      await db.update(scenes).set({ words }).where(eq(scenes.id, s.id));
      return providers.captions;
    }
    case "render": {
      const rows = await db.select().from(scenes).where(eq(scenes.videoId, videoId)).orderBy(asc(scenes.index));
      const input: RenderScene[] = [];
      for (const s of rows) {
        if (s.seconds == null || !s.words || !s.imageKey || !s.audioKey) throw new ProviderError("config", `Scene ${s.index} is not ready to render`);
        const svg = s.imageMime === "image/svg+xml";
        input.push({
          line: s.line,
          seconds: s.seconds,
          words: s.words,
          imageSvg: svg ? new TextDecoder().decode(await storage.get(s.imageKey)) : undefined,
          imageUrl: svg ? undefined : await storage.signedUrl(s.imageKey, 3600),
          audioUrl: await storage.signedUrl(s.audioKey, 3600),
        });
      }
      let musicUrl: string | undefined;
      if (isMusicMood(video.music) && video.music !== "none") {
        const length = input.reduce((n, s) => n + s.seconds, 0);
        const musicKey = `videos/${videoId}/music.wav`;
        await storage.put(musicKey, musicWav(video.music, length), "audio/wav");
        musicUrl = await storage.signedUrl(musicKey, 3600);
      }
      const captionLook = isCaptionLook(video.captions) ? video.captions : "boxes";
      const mp4 = await deps.renderer.render({ scenes: input, captionLook, musicUrl });
      const key = `videos/${videoId}/final.mp4`;
      await storage.put(key, mp4, "video/mp4");
      await db.update(videos).set({ outputKey: key }).where(eq(videos.id, videoId));
      return { provider: "remotion", model: "4.0.551" };
    }
  }
}
