import { emailListed, limitsFrom } from "@popshorts/core";
import { MarketingScreen } from "@popshorts/ui";
import { CreateClient } from "../components/CreateClient";
import { demos } from "../lib/demos";
import { getUser } from "../lib/session";
import { spenderFor } from "../lib/spender";

export const dynamic = "force-dynamic";

/** Signed in: the create form. Signed out: what PopShorts does, with real videos. */
export default async function Page() {
  const user = await getUser();
  if (user) return <CreateClient unlimited={spenderFor(user.email).unlimited} />;
  const openToAll = emailListed(process.env.REAL_PROVIDER_EMAILS, "a visitor");
  return (
    <MarketingScreen
      signInHref="/sign-in"
      privacyHref="/privacy"
      demos={demos}
      freeCredits={limitsFrom(process.env).freeCredits}
      note={openToAll ? undefined : "For now, new accounts get sample videos, with placeholder pictures and no voice. The videos on this page were made with real AI."}
    />
  );
}
