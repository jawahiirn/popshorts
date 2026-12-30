import { randomUUID } from "node:crypto";
import { creditLedger, scenes, steps, videos } from "@popshorts/db";
import type { Db } from "@popshorts/db";
import type { StepKind } from "@popshorts/core";
import { and, eq, inArray, isNotNull, ne, or } from "drizzle-orm";
import { InvalidInput } from "./create";
import { reserveEdit } from "./credits";
import type { Spender } from "./credits";

export interface SceneChange {
  /** New narration. The voice and captions of this scene are made again. */
  line?: string;
  /** Draw this scene's picture again. */
  redraw?: boolean;
  /** What should be different about the new picture. */
  picture?: string;
}

const squash = (s: string | undefined) => (s ?? "").replace(/\s+/g, " ").trim();

/**
 * Changes one scene of a finished video and marks only what depends on it to run again, taking the
 * credits in the same transaction. The old scene is kept until the change has worked. False if this
 * owner has no finished video with that scene, or nothing would change.
 */
export async function editScene(db: Db, ownerId: string, videoId: string, sceneIndex: number, change: SceneChange, spender?: Spender): Promise<boolean> {
  const line = change.line === undefined ? undefined : squash(change.line);
  const picture = squash(change.picture);
  if (line !== undefined && (line.length < 2 || line.length > 300)) throw new InvalidInput("Keep the wording between 2 and 300 characters.");
  if (picture.length > 200) throw new InvalidInput("Keep the change to the picture under 200 characters.");

  return db.transaction(async (tx) => {
    const [scene] = await tx.select().from(scenes).where(and(eq(scenes.videoId, videoId), eq(scenes.index, sceneIndex)));
    if (!scene) return false;
    const newLine = line !== undefined && line !== scene.line ? line : undefined;
    const redraw = change.redraw === true;
    if (newLine === undefined && !redraw) return false;

    // Claiming the video this way means two changes cannot run at once.
    const [claimed] = await tx
      .update(videos)
      .set({ status: "making", editError: null, updatedAt: new Date() })
      .where(and(eq(videos.id, videoId), eq(videos.ownerId, ownerId), eq(videos.status, "ready")))
      .returning({ id: videos.id });
    if (!claimed) return false;

    const charged = spender ? await reserveEdit(tx, ownerId, videoId, spender) : 0;
    const { line: oldLine, imagePrompt, imageKey, imageMime, audioKey, seconds, words } = scene;
    await tx
      .update(videos)
      .set({ edit: { id: randomUUID(), scene: sceneIndex, charged, before: { line: oldLine, imagePrompt, imageKey, imageMime, audioKey, seconds, words } } })
      .where(eq(videos.id, videoId));

    await tx
      .update(scenes)
      .set({
        ...(newLine === undefined ? {} : { line: newLine, audioKey: null, seconds: null, words: null }),
        ...(redraw ? { imageKey: null, imageMime: null } : {}),
        ...(redraw && picture ? { imagePrompt: `${imagePrompt ?? oldLine}. Change: ${picture}` } : {}),
      })
      .where(eq(scenes.id, scene.id));

    const again: StepKind[] = [...(newLine === undefined ? [] : (["voice", "captions"] as const)), ...(redraw ? (["image"] as const) : [])];
    await tx
      .update(steps)
      .set({ status: "waiting", errorClass: null, errorMessage: null })
      .where(and(eq(steps.videoId, videoId), or(and(eq(steps.scene, sceneIndex), inArray(steps.kind, again)), eq(steps.kind, "render"))));
    return true;
  });
}

/**
 * A scene change did not work: the scene goes back to how it was, the video is ready again with its
 * old MP4, and the credits for the change come back. False if no change was being made.
 */
export async function revertEdit(db: Db, videoId: string, message: string): Promise<boolean> {
  return db.transaction(async (tx) => {
    const [video] = await tx
      .update(videos)
      .set({ status: "ready", editError: message, updatedAt: new Date() })
      .where(and(eq(videos.id, videoId), eq(videos.status, "making"), isNotNull(videos.edit)))
      .returning({ ownerId: videos.ownerId, edit: videos.edit });
    if (!video?.edit) return false;
    const { scene, before, charged } = video.edit;
    await tx.update(scenes).set(before).where(and(eq(scenes.videoId, videoId), eq(scenes.index, scene)));
    await tx
      .update(steps)
      .set({ status: "succeeded", errorClass: null, errorMessage: null })
      .where(and(eq(steps.videoId, videoId), ne(steps.status, "succeeded")));
    if (charged > 0) await tx.insert(creditLedger).values({ userId: video.ownerId, videoId, reason: "edit", amount: charged });
    await tx.update(videos).set({ edit: null }).where(eq(videos.id, videoId));
    return true;
  });
}
