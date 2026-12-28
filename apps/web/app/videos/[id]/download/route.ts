import { getVideoFor } from "@popshorts/db";
import { getDb } from "../../../../lib/db";
import { getUser } from "../../../../lib/session";
import { getStorage } from "../../../../lib/storage";

/** Sends the signed-in owner to a five-minute link that saves the MP4. Anyone else gets "not found". */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getUser();
  const { id } = await params;
  const got = user ? await getVideoFor(getDb(), user.id, id) : null;
  if (!got || got.video.status !== "ready" || !got.video.outputKey) return new Response("Not found", { status: 404 });
  const name = got.video.title.replace(/[^A-Za-z0-9]+/g, "-").replace(/^-+|-+$/g, "").toLowerCase() || "video";
  const url = await getStorage().signedUrl(got.video.outputKey, 300, `${name}.mp4`);
  return new Response(null, { status: 302, headers: { location: url, "cache-control": "no-store" } });
}
