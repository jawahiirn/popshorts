// Copies packages/video/src into apps/tasks/remotion-src so the Remotion bundler can read it inside the image.
import { copyFileSync, cpSync, rmSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const from = resolve(here, "../../../packages/video/src");
const to = resolve(here, "../remotion-src");
rmSync(to, { recursive: true, force: true });
cpSync(from, to, { recursive: true });
// packages/video re-exports the caption rules from core; the Remotion bundle gets the real file.
copyFileSync(resolve(here, "../../../packages/core/src/captions.ts"), resolve(to, "captions.ts"));
console.log("synced", from, "->", to);
