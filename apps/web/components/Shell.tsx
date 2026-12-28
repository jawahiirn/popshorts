"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { AppShell } from "@popshorts/ui";

const nav = [
  { label: "New story", href: "/" },
  { label: "Shelf", href: "/library" },
];

const sampleBanner = "Sample mode. On this account pictures are placeholders and voices are silent.";

export function Shell({ children, sample = false, credits = "" }: { children: ReactNode; sample?: boolean; credits?: string }) {
  const path = usePathname();
  const items = nav.map((n) => ({ ...n, current: n.href === "/" ? path === "/" : path.startsWith(n.href) }));
  const signedOutPage = path.startsWith("/sign-in");
  return (
    <AppShell nav={signedOutPage ? [] : items} credits={credits} banner={sample ? sampleBanner : undefined}>
      {children}
    </AppShell>
  );
}
