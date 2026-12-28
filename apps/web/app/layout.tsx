import type { Metadata } from "next";
import { Bricolage_Grotesque } from "next/font/google";
import { creditBalance } from "@popshorts/pipeline";
import { Shell } from "../components/Shell";
import { getDb } from "../lib/db";
import { getUser } from "../lib/session";
import { spenderFor } from "../lib/spender";
import "./globals.css";

// The tokens name --font-bricolage; headings are set narrow with font-stretch.
const bricolage = Bricolage_Grotesque({
  subsets: ["latin"],
  axes: ["wdth", "opsz"],
  variable: "--font-bricolage",
  display: "swap",
});

export const metadata: Metadata = {
  title: "PopShorts",
  description: "PopShorts turns one sentence into a narrated, captioned short video.",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const user = await getUser();
  const spender = user ? spenderFor(user.email) : null;
  const sample = spender !== null && !spender.real;
  let credits = "";
  if (user && spender && !spender.unlimited) {
    credits = `${Math.max(0, await creditBalance(getDb(), user.id, spender.limits))} credits`;
  }
  return (
    <html lang="en" className={bricolage.variable}>
      <body className="bg-paper font-sans text-base text-ink">
        <Shell sample={sample} credits={credits} signedIn={user !== null}>{children}</Shell>
      </body>
    </html>
  );
}
