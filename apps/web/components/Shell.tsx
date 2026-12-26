"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { AppShell } from "@popshorts/ui";
import { credits, nav, sampleBanner } from "../lib/sample";

// Screens still on sample data; the banner says so.
const samplePaths = ["/", "/making", "/failed", "/watch", "/welcome"];

export function Shell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const items = nav.map((n) => ({ ...n, current: n.href === "/" ? path === "/" : path.startsWith(n.href) }));
  const sample = samplePaths.includes(path);
  return (
    <AppShell nav={items} credits={sample ? credits : ""} banner={sample ? sampleBanner : undefined}>
      {children}
    </AppShell>
  );
}
