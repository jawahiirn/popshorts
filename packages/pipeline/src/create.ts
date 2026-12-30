import { planSteps, isCaptionLook, isLanguage, isMusicMood, isSeconds, isVoice, sceneCountFor } from "@popshorts/core";
import type { Seconds } from "@popshorts/core";
import { scenes, steps, videos } from "@popshorts/db";
import type { Db } from "@popshorts/db";
import { and, eq, inArray, ne, or, sql } from "drizzle-orm";
import { heldFor, reserve } from "./credits";
import type { Spender } from "./credits";

const kinds = ["bedtime", "thriller", "comedy", "funfact"];
const styles = ["realistic", "cartoon", "watercolour", "comic", "poster"];

export interface NewVideo {
  topic: string;
  kind: string;
  style: string;
  seconds: number;
  voice?: string;
  language?: string;
  captions?: string;
  music?: string;
}

export class InvalidInput extends Error {}

export function validateNewVideo(input: NewVideo): NewVideo {
  const topic = input.topic.replace(/\s+/g, " ").trim();
  if (topic.length < 3) throw new InvalidInput("Say what the video is about, in at least a few words.");
  if (topic.length > 400) throw new InvalidInput("Keep the topic under 400 characters.");
  if (!kinds.includes(input.kind)) throw new InvalidInput("Pick a kind of story.");
  if (!styles.includes(input.style)) throw new InvalidInput("Pick a drawing style.");
  if (!isSeconds(input.seconds)) throw new InvalidInput("Pick 15, 30 or 60 seconds.");
  const voice = input.voice ?? "default";
  const language = input.language ?? "en";
  if (!isVoice(voice)) throw new InvalidInput("Pick a voice.");
  if (!isLanguage(language)) throw new InvalidInput("Pick a language.");
  const captions = input.captions ?? "boxes";
  const music = input.music ?? "none";
  if (!isCaptionLook(captions)) throw new InvalidInput("Pick a caption look.");
  if (!isMusicMood(music)) throw new InvalidInput("Pick the music.");
  return { ...input, topic, voice, language, captions, music };
}

/**
 * Saves a new video and every step it will need, all waiting. Returns its id. With `spender`, takes
 * the credits in the same transaction, so a refused video is not saved. The web app always passes it.
 */
export async function createVideo(db: Db, ownerId: string, raw: NewVideo, spender?: Spender): Promise<string> {
  const input = validateNewVideo(raw);
  const count = sceneCountFor[input.seconds as 15 | 30 | 60];
  return db.transaction(async (tx) => {
    const [video] = await tx
      .insert(videos)
      .values({ ownerId, title: input.topic.slice(0, 60), topic: input.topic, kind: input.kind, style: input.style, seconds: input.seconds, voice: input.voice, language: input.language, captions: input.captions, music: input.music })
      .returning({ id: videos.id });
    if (spender) await reserve(tx, ownerId, video.id, input.seconds as Seconds, spender);
    await tx.insert(steps).values(planSteps(count).map((s) => ({ videoId: video.id, kind: s.kind, scene: s.scene })));
    return video.id;
  });
}

/** After a failure: failed and canceled steps start over, finished steps stay finished. True if the owner's video was reset. */
export async function prepareRetry(db: Db, ownerId: string, videoId: string, spender?: Spender): Promise<boolean> {
  return db.transaction(async (tx) => {
    const [video] = await tx.select({ id: videos.id, status: videos.status, seconds: videos.seconds }).from(videos).where(and(eq(videos.id, videoId), eq(videos.ownerId, ownerId)));
    if (!video || video.status !== "failed") return false;
    // A failed video was given its credits back, so running it again takes them again.
    if (spender && (await heldFor(tx, videoId)) <= 0) await reserve(tx, ownerId, videoId, video.seconds as Seconds, spender);
    await tx
      .update(steps)
      .set({ status: "waiting", errorClass: null, errorMessage: null })
      .where(and(eq(steps.videoId, videoId), inArray(steps.status, ["failed", "canceled"])));
    await tx.update(videos).set({ status: "making", updatedAt: new Date() }).where(eq(videos.id, videoId));
    return true;
  });
}

/** Changes the wording of one scene of a failed video and marks what depends on it to run again. */
export async function editSceneLine(db: Db, ownerId: string, videoId: string, sceneIndex: number, line: string): Promise<boolean> {
  const text = line.replace(/\s+/g, " ").trim();
  if (text.length < 2 || text.length > 300) throw new InvalidInput("Keep the wording between 2 and 300 characters.");
  return db.transaction(async (tx) => {
    const [video] = await tx.select({ id: videos.id, status: videos.status }).from(videos).where(and(eq(videos.id, videoId), eq(videos.ownerId, ownerId)));
    if (!video || video.status !== "failed") return false;
    const changed = await tx
      .update(scenes)
      .set({ line: text, imagePrompt: sql`'scene ' || ${scenes.index} || ': ' || ${text}`, audioKey: null, imageKey: null, imageMime: null, seconds: null, words: null })
      .where(and(eq(scenes.videoId, videoId), eq(scenes.index, sceneIndex)))
      .returning({ id: scenes.id });
    if (changed.length === 0) return false;
    await tx
      .update(steps)
      .set({ status: "waiting", errorClass: null, errorMessage: null })
      .where(and(eq(steps.videoId, videoId), ne(steps.kind, "script"), or(eq(steps.scene, sceneIndex), eq(steps.kind, "render"))));
    return true;
  });
}
