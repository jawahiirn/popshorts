import { videoCredits } from "@popshorts/core";
import { listVideos, thumbnailKeys } from "@popshorts/db";
import { creditBalance, expireStuck } from "@popshorts/pipeline";
import { FirstVisitScreen } from "@popshorts/ui";
import { LibraryClient } from "../../components/LibraryClient";
import { SignOutButton } from "../../components/SignInClient";
import { getDb } from "../../lib/db";
import { requireUser } from "../../lib/session";
import { spenderFor } from "../../lib/spender";
import { sign } from "../../lib/storage";
import { libraryView } from "../../lib/view";

export const metadata = { title: "Your shelf | PopShorts" };
export const dynamic = "force-dynamic";

export default async function Page() {
  const user = await requireUser();
  await expireStuck(getDb(), user.id);
  const rows = await listVideos(getDb(), user.id);
  const keys = await thumbnailKeys(getDb(), user.id);
  const videos = await Promise.all(rows.map(async (row) => ({ ...libraryView(row), thumbnailUrl: keys.has(row.id) ? await sign(keys.get(row.id)!) : undefined })));
  const spender = spenderFor(user.email);
  const credits = Math.max(0, await creditBalance(getDb(), user.id, spender.limits));
  return (
    <>
      {rows.length === 0 ? (
        <FirstVisitScreen createHref="/" freeCredits={credits} costCredits={videoCredits[30]} note={spender.unlimited ? "Your account needs no credits." : undefined} />
      ) : (
        <LibraryClient initial={videos} />
      )}
      <div className="mx-auto flex max-w-5xl items-center gap-3 px-4 py-6 sm:px-8">
        <p className="text-sm text-soft">Signed in as {user.name}</p>
        <SignOutButton />
      </div>
    </>
  );
}
