import type { Metadata } from "next";
import { Bricolage_Grotesque } from "next/font/google";
import { Shell } from "../components/Shell";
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
  description: "PopShorts turns one sentence into a narrated, captioned short video. Not open yet.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={bricolage.variable}>
      <body className="bg-paper font-sans text-base text-ink">
        <Shell>{children}</Shell>
      </body>
    </html>
  );
}
