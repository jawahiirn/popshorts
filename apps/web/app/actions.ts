"use server";

import { revalidatePath } from "next/cache";
import { InvalidInput, createVideo, editSceneLine, prepareRetry } from "@popshorts/pipeline";
import { deleteVideoFor, getVideoFor, steps, videos } from "@popshorts/db";
import type { Db } from "@popshorts/db";
import { and, eq } from "drizzle-orm";
import { stepKinds } from "@popshorts/core";
import type { VideoView } from "@popshorts/ui";
import { getDb } from "../lib/db";
import { requireUser } from "../lib/session";
import { sign } from "../lib/storage";
import { startMaking } from "../lib/trigger";
import { toVideoView } from "../lib/view";

// Server actions are public endpoints: each one checks the session and the owner itself.

export type ActionResult<T> = ({ ok: true } & T) | { ok: false; error: string };

/** If the worker cannot be started, say so on the video instead of leaving it spinning. */
async function markStartFailed(db: Db, videoId: string) {
  const rows = await db.select().from(steps).where(and(eq(steps.videoId, videoId), eq(steps.status, "waiting")));
  const first = rows.sort((a, b) => stepKinds.indexOf(a.kind) * 100 + (a.scene ?? 0) - (stepKinds.indexOf(b.kind) * 100 + (b.scene ?? 0)))[0];
  if (first) {
    await db
      .update(steps)
      .set({ status: "failed", errorClass: "config", errorMessage: "The background worker could not be started" })
      .where(eq(steps.id, first.id));
  }
  await db.update(videos).set({ status: "failed", updatedAt: new Date() }).where(eq(videos.id, videoId));
}

export async function createVideoAction(input: { topic: string; kind: string; style: string; seconds: number }): Promise<ActionResult<{ id: string }>> {
  const user = await requireUser();
  const db = getDb();
  try {
    const id = await createVideo(db, user.id, input);
    try {
      const runId = await startMaking(id, id);
      await db.update(videos).set({ runId }).where(eq(videos.id, id));
    } catch {
      await markStartFailed(db, id);
    }
    revalidatePath("/library");
    return { ok: true, id };
  } catch (e) {
    if (e instanceof InvalidInput) return { ok: false, error: e.message };
    throw e;
  }
}

/** Retry a failed video, optionally with new wording for one scene. Finished steps are not redone. */
export async function retryVideoAction(id: string, edit?: { sceneIndex: number; line: string }): Promise<ActionResult<object>> {
  const user = await requireUser();
  const db = getDb();
  try {
    if (edit && !(await editSceneLine(db, user.id, id, edit.sceneIndex, edit.line))) return { ok: false, error: "That video cannot be changed." };
    if (!(await prepareRetry(db, user.id, id))) return { ok: false, error: "Only a failed video can be retried." };
  } catch (e) {
    if (e instanceof InvalidInput) return { ok: false, error: e.message };
    throw e;
  }
  try {
    const runId = await startMaking(id, `${id}:${Date.now()}`);
    await db.update(videos).set({ runId }).where(eq(videos.id, id));
  } catch {
    await markStartFailed(db, id);
  }
  return { ok: true };
}

export async function getVideoViewAction(id: string): Promise<VideoView | null> {
  const user = await requireUser();
  const got = await getVideoFor(getDb(), user.id, id);
  return got ? toVideoView(got.video, got.scenes, got.steps, sign) : null;
}

export async function deleteVideo(id: string): Promise<{ deleted: boolean }> {
  const user = await requireUser();
  const deleted = await deleteVideoFor(getDb(), user.id, id);
  revalidatePath("/library");
  return { deleted };
}
