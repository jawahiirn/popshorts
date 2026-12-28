import { logger, task } from "@trigger.dev/sdk";
import { createDb, user, videos } from "@popshorts/db";
import { abandonVideo, runPipeline } from "@popshorts/pipeline";
import { chooseProviders } from "@popshorts/providers";
import { r2Storage } from "@popshorts/storage";
import { eq } from "drizzle-orm";
import { renderStory } from "../render";

/**
 * Makes one video from its saved state: script, then voice, picture and captions for every scene,
 * then render. The database is the record; this task only executes, and is safe to run twice.
 * Real providers run only for the owner emails in REAL_PROVIDER_EMAILS (phase 5); everyone else gets
 * placeholder pictures and silent voices.
 */
export const makeVideo = task({
  id: "make-video",
  machine: "medium-2x",
  maxDuration: 1500,
  retry: { maxAttempts: 1 }, // steps retry themselves; the Retry button starts a new run
  // The run itself broke (not one step): show it on the video instead of leaving it "making".
  onFailure: async ({ payload }: { payload: { videoId: string } }) => {
    await abandonVideo(createDb(), payload.videoId, "retryable", "The job stopped before it finished");
  },
  run: async (payload: { videoId: string }) => {
    const db = createDb();
    const [owner] = await db
      .select({ email: user.email })
      .from(videos)
      .innerJoin(user, eq(user.id, videos.ownerId))
      .where(eq(videos.id, payload.videoId))
      .limit(1);
    const providers = chooseProviders(process.env, owner?.email ?? "");
    logger.log("providers", { script: providers.script.provider, voice: providers.voice.provider, image: providers.image.provider });
    const status = await runPipeline(
      {
        db,
        storage: r2Storage(),
        providers,
        renderer: { render: ({ scenes }) => renderStory(scenes, (p) => logger.log(`render ${p}%`)) },
        log: (message, data) => logger.log(message, data),
      },
      payload.videoId,
    );
    return { videoId: payload.videoId, status };
  },
});
