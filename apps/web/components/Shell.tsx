"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { AppShell } from "@popshorts/ui";

const nav = [
  { label: "New story", href: "/" },
  { label: "Shelf", href: "/library" },
];

const sampleBanner = "Sample mode. On this account pictures are placeholders and voices are silent.";

export function Shell({ children, sample = false, credits = "", signedIn = false }: { children: ReactNode; sample?: boolean; credits?: string; signedIn?: boolean }) {
  const path = usePathname();
  const signInPage = path.startsWith("/sign-in");
  const items = signedIn && !signInPage ? nav.map((n) => ({ ...n, current: n.href === "/" ? path === "/" : path.startsWith(n.href) })) : [];
  const action = signedIn || signInPage ? undefined : { label: "Sign in", href: "/sign-in" };
  return (
    <AppShell nav={items} action={action} credits={credits} banner={sample ? sampleBanner : undefined}>
      {children}
    </AppShell>
  );
}
