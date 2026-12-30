import { isUuid, steps, videos } from "@popshorts/db";
import type { Db } from "@popshorts/db";
import { stepKinds } from "@popshorts/core";
import type { ErrorClass } from "@popshorts/core";
import { and, eq } from "drizzle-orm";
import { settle } from "./credits";
import { revertEdit } from "./edit";

/** Longer than the task may run (25 minutes), so a video this quiet has no job working on it. */
export const STUCK_AFTER_MS = 30 * 60_000;

/**
 * Ends a video that is still "making" but will never finish: the first unfinished step is marked
 * failed (so Retry appears) and the rest canceled (so a late run cannot carry on by itself).
 * Does nothing to a finished video. Returns true if it changed anything.
 */
export async function abandonVideo(db: Db, videoId: string, errorClass: ErrorClass, message: string): Promise<boolean> {
  // A finished video that was only having a scene changed goes back to how it was.
  if (await revertEdit(db, videoId, "The change did not work. Your video is as it was, and nothing was charged.")) return true;
  const changed = await db.transaction(async (tx) => {
    const [video] = await tx
      .update(videos)
      .set({ status: "failed", updatedAt: new Date() })
      .where(and(eq(videos.id, videoId), eq(videos.status, "making")))
      .returning({ id: videos.id });
    if (!video) return false;
    const rows = await tx.select().from(steps).where(eq(steps.videoId, videoId));
    const order = (s: (typeof rows)[number]) => (s.scene ?? 0) * 10 + stepKinds.indexOf(s.kind) + (s.kind === "render" ? 1000 : 0);
    const open = rows.filter((s) => s.status !== "succeeded" && s.status !== "failed" && s.status !== "canceled").sort((a, b) => order(a) - order(b));
    let needsFailure = !rows.some((s) => s.status === "failed");
    for (const s of open) {
      await tx
        .update(steps)
        .set(needsFailure ? { status: "failed", errorClass, errorMessage: message, finishedAt: new Date() } : { status: "canceled" })
        .where(eq(steps.id, s.id));
      needsFailure = false;
    }
    return true;
  });
  if (changed) await settle(db, videoId);
  return changed;
}

/**
 * Abandons this owner's videos (or one of them) that have shown no activity for STUCK_AFTER_MS, for
 * example because the worker crashed or ran out of time. Pages call this before reading.
 */
export async function expireStuck(db: Db, ownerId: string, videoId?: string, now: Date = new Date()): Promise<string[]> {
  if (videoId && !isUuid(videoId)) return [];
  const mine = and(eq(videos.ownerId, ownerId), eq(videos.status, "making"));
  const rows = await db
    .select({ id: videos.id, updatedAt: videos.updatedAt })
    .from(videos)
    .where(videoId ? and(mine, eq(videos.id, videoId)) : mine);
  const gone: string[] = [];
  for (const video of rows) {
    const own = await db.select({ startedAt: steps.startedAt, finishedAt: steps.finishedAt }).from(steps).where(eq(steps.videoId, video.id));
    const last = Math.max(video.updatedAt.getTime(), ...own.flatMap((s) => [s.startedAt?.getTime() ?? 0, s.finishedAt?.getTime() ?? 0]));
    if (now.getTime() - last <= STUCK_AFTER_MS) continue;
    if (await abandonVideo(db, video.id, "retryable", "The job stopped before it finished")) gone.push(video.id);
  }
  return gone;
}
