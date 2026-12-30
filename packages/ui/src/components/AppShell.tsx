import Link from "next/link";
import type { ReactNode } from "react";

export interface NavItem {
  label: string;
  href: string;
  current?: boolean;
}

/** The page frame: wordmark, two destinations, credits. */
export function AppShell({ nav, credits, action, banner, children }: {
  nav: NavItem[];
  credits: string;
  /** The one thing to do from any page, such as signing in. A yellow button at the top right. */
  action?: NavItem;
  /** For example "Sample data" while screens are not connected yet. */
  banner?: string;
  children: ReactNode;
}) {
  return (
    <div className="min-h-screen bg-paper text-ink">
      {banner ? (
        <p className="border-b-3 border-ink bg-accent px-4 py-2 text-sm font-bold">{banner}</p>
      ) : null}
      <header className="flex flex-wrap items-center gap-x-6 border-b-3 border-ink px-4 py-2 sm:px-8">
        <Link href="/" className="min-h-11 content-center text-xl font-extrabold [font-stretch:75%]">PopShorts</Link>
        <nav aria-label="Main" className="order-3 flex basis-full gap-1 sm:order-none sm:basis-auto sm:flex-1">
          {nav.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              aria-current={item.current ? "page" : undefined}
              className={`min-h-11 content-center rounded-block px-3 font-bold ${item.current ? "bg-accent" : ""}`}
            >
              {item.label}
            </Link>
          ))}
        </nav>
        <span className="ml-auto sm:ml-0">{credits}</span>
        {action ? (
          <Link href={action.href} className="ml-auto inline-flex min-h-11 items-center rounded-block border-3 border-ink bg-accent px-4 font-bold text-ink">
            {action.label}
          </Link>
        ) : null}
      </header>
      {children}
    </div>
  );
}
