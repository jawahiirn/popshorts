import { listVideos } from "@popshorts/db";
import { expireStuck } from "@popshorts/pipeline";
import { FirstVisitScreen } from "@popshorts/ui";
import { LibraryClient } from "../../components/LibraryClient";
import { SignOutButton } from "../../components/SignInClient";
import { getDb } from "../../lib/db";
import { requireUser } from "../../lib/session";
import { libraryView } from "../../lib/view";

export const metadata = { title: "Your shelf | PopShorts" };
export const dynamic = "force-dynamic";

export default async function Page() {
  const user = await requireUser();
  await expireStuck(getDb(), user.id);
  const rows = await listVideos(getDb(), user.id);
  return (
    <>
      {rows.length === 0 ? (
        <FirstVisitScreen createHref="/" freeCredits={0} costCredits={1} note="Free while PopShorts is being tested." />
      ) : (
        <LibraryClient initial={rows.map(libraryView)} />
      )}
      <div className="mx-auto flex max-w-5xl items-center gap-3 px-4 py-6 sm:px-8">
        <p className="text-sm text-soft">Signed in as {user.name}</p>
        <SignOutButton />
      </div>
    </>
  );
}
