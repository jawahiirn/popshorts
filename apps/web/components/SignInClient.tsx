"use client";

import { useRouter } from "next/navigation";
import { Button } from "@popshorts/ui";
import { authClient } from "../lib/auth-client";

export function SignInButtons({ google, github }: { google: boolean; github: boolean }) {
  const go = (provider: "google" | "github") => authClient.signIn.social({ provider, callbackURL: "/library" });
  return (
    <div className="mt-6 flex flex-col gap-3 sm:flex-row">
      {google ? <Button tone="accent" onClick={() => go("google")}>Continue with Google</Button> : null}
      {github ? <Button className="border-paper bg-transparent text-paper" onClick={() => go("github")}>Continue with GitHub</Button> : null}
    </div>
  );
}

export function SignOutButton() {
  const router = useRouter();
  return (
    <Button className="min-h-11 px-3" onClick={() => authClient.signOut().then(() => router.push("/"))}>
      Sign out
    </Button>
  );
}
