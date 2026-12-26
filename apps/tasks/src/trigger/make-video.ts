import { logger, task } from "@trigger.dev/sdk";
import { createDb } from "@popshorts/db";
import { runPipeline } from "@popshorts/pipeline";
import { fakeProviders } from "@popshorts/providers";
import { r2Storage } from "@popshorts/storage";
import { renderStory } from "../render";

/**
 * Makes one video from its saved state: script, then voice, picture and captions for every scene,
 * then render. The database is the record; this task only executes, and is safe to run twice.
 * Phase 4 uses the fake providers: placeholder pictures and silent voices.
 */
export const makeVideo = task({
  id: "make-video",
  machine: "medium-2x",
  maxDuration: 1500,
  retry: { maxAttempts: 1 }, // steps retry themselves; the Retry button starts a new run
  run: async (payload: { videoId: string }) => {
    const status = await runPipeline(
      {
        db: createDb(),
        storage: r2Storage(),
        providers: fakeProviders(),
        renderer: { render: ({ scenes }) => renderStory(scenes, (p) => logger.log(`render ${p}%`)) },
        log: (message, data) => logger.log(message, data),
      },
      payload.videoId,
    );
    return { videoId: payload.videoId, status };
  },
});
