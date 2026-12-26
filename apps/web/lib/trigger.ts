import "server-only";
import { tasks } from "@trigger.dev/sdk";

/** Starts the make-video task. `key` makes a repeated start for the same state a no-op. */
export async function startMaking(videoId: string, key: string): Promise<string> {
  if (!process.env.TRIGGER_SECRET_KEY) throw new Error("TRIGGER_SECRET_KEY is not set");
  const handle = await tasks.trigger("make-video", { videoId }, { idempotencyKey: key });
  return handle.id;
}
