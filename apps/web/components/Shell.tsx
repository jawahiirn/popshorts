"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { AppShell } from "@popshorts/ui";

const nav = [
  { label: "New story", href: "/" },
  { label: "Shelf", href: "/library" },
];

// Real providers are not connected yet, so every picture and voice is a placeholder.
const banner = "Test mode. Pictures are placeholders and voices are silent until real providers are connected.";

export function Shell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const items = nav.map((n) => ({ ...n, current: n.href === "/" ? path === "/" : path.startsWith(n.href) }));
  const signedOutPage = path.startsWith("/sign-in");
  return (
    <AppShell nav={signedOutPage ? [] : items} credits="" banner={banner}>
      {children}
    </AppShell>
  );
}
