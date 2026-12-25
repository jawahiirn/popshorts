import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import postcss from "postcss";
import tailwind from "@tailwindcss/postcss";
import { describe, expect, it } from "vitest";

const webDir = resolve(import.meta.dirname, "..");
const tokensPath = resolve(webDir, "../../packages/ui/tokens.css");

// Compile the real tokens with Tailwind, asking for specific classes.
async function compile(candidates: string[]) {
  const css = `@import "tailwindcss";
@import "${tokensPath.replaceAll("\\", "/")}";
@source inline("${candidates.join(" ")}");`;
  const result = await postcss([tailwind()]).process(css, { from: resolve(webDir, "app/globals.css") });
  return result.css;
}

describe("design tokens", () => {
  it("compile and define the named colours, radius and sizes", async () => {
    const out = await compile(["bg-paper", "text-ink", "bg-accent", "bg-danger", "bg-field", "rounded-block", "text-display", "font-sans", "shadow-press"]);
    for (const cls of ["bg-paper", "text-ink", "bg-accent", "bg-danger", "bg-field", "rounded-block", "text-display", "font-sans", "shadow-press"]) {
      expect(out, cls).toContain(`.${cls}`);
    }
    expect(out).toContain("--story-field");
  });

  it("do not generate default Tailwind colours, radii, sizes or shadows", async () => {
    const banned = ["bg-indigo-500", "text-violet-600", "bg-blue-500", "bg-white", "text-black", "rounded-2xl", "rounded-lg", "text-4xl", "text-xs", "shadow-lg", "shadow-md", "font-mono", "ease-in-out"];
    const out = await compile(banned);
    for (const cls of banned) expect(out, cls).not.toContain(`.${cls}`);
  });
});

describe("config", () => {
  it("next.config has no env entry", () => {
    const text = readFileSync(resolve(webDir, "next.config.ts"), "utf8").replace(/\/\/.*$/gm, "");
    expect(text).not.toMatch(/\benv\s*:/);
  });

  it("no source file names a secret NEXT_PUBLIC_", () => {
    const text = readFileSync(resolve(webDir, "../../.env.example"), "utf8").replace(/^#.*$/gm, "");
    expect(text).not.toMatch(/NEXT_PUBLIC_/);
  });
});
