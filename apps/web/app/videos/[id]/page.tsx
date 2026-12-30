import { notFound } from "next/navigation";
import { getVideoFor } from "@popshorts/db";
import { expireStuck } from "@popshorts/pipeline";
import { VideoClient } from "../../../components/VideoClient";
import { getDb } from "../../../lib/db";
import { requireUser } from "../../../lib/session";
import { sign } from "../../../lib/storage";
import { spenderFor } from "../../../lib/spender";
import { toVideoView } from "../../../lib/view";

export const metadata = { title: "Video | PopShorts" };
export const dynamic = "force-dynamic";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  await expireStuck(getDb(), user.id, id);
  const got = await getVideoFor(getDb(), user.id, id); // someone else's video looks the same as none
  if (!got) notFound();
  return <VideoClient initial={await toVideoView(got.video, got.scenes, got.steps, sign)} unlimited={spenderFor(user.email).unlimited} />;
}
