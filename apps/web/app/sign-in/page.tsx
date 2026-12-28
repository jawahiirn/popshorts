import { redirect } from "next/navigation";
import { SignInButtons } from "../../components/SignInClient";
import { config } from "../../lib/config";
import { getUser } from "../../lib/session";

export const metadata = { title: "Sign in | PopShorts" };
export const dynamic = "force-dynamic";

export default async function Page() {
  if (await getUser()) redirect("/library");
  const c = config();
  return (
    <main data-story="bedtime" className="on-field min-h-[32rem] bg-field px-4 py-12 text-paper sm:px-8">
      <div className="mx-auto max-w-xl">
        <h1 className="text-display font-extrabold [font-stretch:80%]">Sign in to make videos</h1>
        {c.ready ? (
          <>
            <p className="mt-4 text-lg font-bold">Your videos are private to your account. PopShorts asks Google or GitHub only for your name, email and picture. <a href="/privacy" className="underline">Privacy</a>.</p>
            <SignInButtons google={c.providers.google} github={c.providers.github} />
          </>
        ) : (
          <p role="status" className="mt-4 text-lg font-bold">
            Sign-in is not set up yet. The site owner still has to add: {c.missing.join(", ") || "a Google or GitHub app"}.
          </p>
        )}
      </div>
    </main>
  );
}
