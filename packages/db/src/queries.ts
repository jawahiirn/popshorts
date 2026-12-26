import { and, asc, desc, eq } from "drizzle-orm";
import type { Db } from "./client";
import { scenes, steps, videos } from "./schema";

// Every query that reads or changes a user's data takes the owner's id and filters on it.
// Asking for someone else's video gives the same answer as asking for one that does not exist.

export async function listVideos(db: Db, ownerId: string) {
  return db.select().from(videos).where(eq(videos.ownerId, ownerId)).orderBy(desc(videos.createdAt));
}

export async function getVideoFor(db: Db, ownerId: string, id: string) {
  if (!isUuid(id)) return null;
  const [video] = await db.select().from(videos).where(and(eq(videos.id, id), eq(videos.ownerId, ownerId)));
  if (!video) return null;
  const [sceneRows, stepRows] = await Promise.all([
    db.select().from(scenes).where(eq(scenes.videoId, id)).orderBy(asc(scenes.index)),
    db.select().from(steps).where(eq(steps.videoId, id)),
  ]);
  return { video, scenes: sceneRows, steps: stepRows };
}

/** Returns true if a video of this owner was deleted. */
export async function deleteVideoFor(db: Db, ownerId: string, id: string): Promise<boolean> {
  if (!isUuid(id)) return false;
  const gone = await db.delete(videos).where(and(eq(videos.id, id), eq(videos.ownerId, ownerId))).returning({ id: videos.id });
  return gone.length > 0;
}

export function isUuid(s: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);
}
