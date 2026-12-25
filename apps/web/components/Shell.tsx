"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { AppShell } from "@popshorts/ui";
import { credits, nav, sampleBanner } from "../lib/sample";

export function Shell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const items = nav.map((n) => ({ ...n, current: n.href === "/" ? path === "/" : path.startsWith(n.href) }));
  return (
    <AppShell nav={items} credits={credits} banner={sampleBanner}>
      {children}
    </AppShell>
  );
}
