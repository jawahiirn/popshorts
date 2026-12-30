"use server";

import { revalidatePath } from "next/cache";
import { InvalidInput, LimitReached, abandonVideo, createVideo, editScene, editSceneLine, expireStuck, prepareRetry } from "@popshorts/pipeline";
import { deleteVideoFor, getVideoFor, videos } from "@popshorts/db";
import type { Db } from "@popshorts/db";
import { eq } from "drizzle-orm";
import type { VideoView } from "@popshorts/ui";
import { getDb } from "../lib/db";
import { requireUser } from "../lib/session";
import { spenderFor } from "../lib/spender";
import { getStorage, sign } from "../lib/storage";
import { startMaking } from "../lib/trigger";
import { toVideoView } from "../lib/view";

// Server actions are public endpoints: each one checks the session and the owner itself.

export type ActionResult<T> = ({ ok: true } & T) | { ok: false; error: string };

/** If the worker cannot be started, say so on the video instead of leaving it spinning. */
async function markStartFailed(db: Db, videoId: string) {
  await abandonVideo(db, videoId, "config", "The background worker could not be started");
}

export async function createVideoAction(input: { topic: string; kind: string; style: string; seconds: number; voice?: string; language?: string; captions?: string; music?: string }): Promise<ActionResult<{ id: string }>> {
  const user = await requireUser();
  const db = getDb();
  try {
    await expireStuck(db, user.id); // gives back credits held by videos that died
    const id = await createVideo(db, user.id, input, spenderFor(user.email));
    try {
      const runId = await startMaking(id, id);
      await db.update(videos).set({ runId }).where(eq(videos.id, id));
    } catch {
      await markStartFailed(db, id);
    }
    revalidatePath("/", "layout"); // the shelf and the credits in the header
    return { ok: true, id };
  } catch (e) {
    if (e instanceof InvalidInput || e instanceof LimitReached) return { ok: false, error: e.message };
    throw e;
  }
}

/** Retry a failed video, optionally with new wording for one scene. Finished steps are not redone. */
export async function retryVideoAction(id: string, edit?: { sceneIndex: number; line: string }): Promise<ActionResult<object>> {
  const user = await requireUser();
  const db = getDb();
  try {
    if (edit && !(await editSceneLine(db, user.id, id, edit.sceneIndex, edit.line))) return { ok: false, error: "That video cannot be changed." };
    if (!(await prepareRetry(db, user.id, id, spenderFor(user.email)))) return { ok: false, error: "Only a failed video can be retried." };
  } catch (e) {
    if (e instanceof InvalidInput || e instanceof LimitReached) return { ok: false, error: e.message };
    throw e;
  }
  try {
    const runId = await startMaking(id, `${id}:${Date.now()}`);
    await db.update(videos).set({ runId }).where(eq(videos.id, id));
  } catch {
    await markStartFailed(db, id);
  }
  revalidatePath("/", "layout");
  return { ok: true };
}

/** Change one scene of a finished video. Only what depends on the change is made again. */
export async function editSceneAction(id: string, sceneIndex: number, change: { line?: string; redraw?: boolean; picture?: string }): Promise<ActionResult<object>> {
  const user = await requireUser();
  const db = getDb();
  try {
    if (!(await editScene(db, user.id, id, sceneIndex, change, spenderFor(user.email)))) return { ok: false, error: "There is nothing to change, or a change is already being made." };
  } catch (e) {
    if (e instanceof InvalidInput || e instanceof LimitReached) return { ok: false, error: e.message };
    throw e;
  }
  try {
    const runId = await startMaking(id, `${id}:edit:${Date.now()}`);
    await db.update(videos).set({ runId }).where(eq(videos.id, id));
  } catch {
    await markStartFailed(db, id); // puts the finished video back
  }
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function getVideoViewAction(id: string): Promise<VideoView | null> {
  const user = await requireUser();
  await expireStuck(getDb(), user.id, id);
  const got = await getVideoFor(getDb(), user.id, id);
  return got ? toVideoView(got.video, got.scenes, got.steps, sign) : null;
}

export async function deleteVideo(id: string): Promise<{ deleted: boolean }> {
  const user = await requireUser();
  const deleted = await deleteVideoFor(getDb(), user.id, id);
  if (deleted) {
    try {
      await getStorage().removeAll(`videos/${id}/`); // only after the owner check above
    } catch {
      console.error("Could not delete the files of a deleted video", id);
    }
  }
  revalidatePath("/library");
  return { deleted };
}
