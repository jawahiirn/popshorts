import { defineConfig } from "@trigger.dev/sdk";
import { additionalFiles, additionalPackages, aptGet } from "@trigger.dev/build/extensions/core";

// The project ref is an identifier, not a secret.
export default defineConfig({
  project: "proj_oenopiuoddqzsfhusfmb",
  runtime: "node",
  logLevel: "log",
  maxDuration: 1800,
  dirs: ["./src/trigger"],
  retries: {
    enabledInDev: false,
    default: { maxAttempts: 2, minTimeoutInMs: 60_000, maxTimeoutInMs: 120_000, factor: 2 },
  },
  build: {
    // Remotion's bundler and renderer use native binaries and webpack, so they are installed, not inlined.
    external: ["remotion", "react", "react-dom", "@remotion/bundler", "@remotion/renderer", "@remotion/google-fonts", "esbuild", "ws", "@neondatabase/serverless"],
    extensions: [
      // Chrome Headless Shell needs these system libraries (see remotion.dev/docs/miscellaneous/linux-dependencies).
      aptGet({
        packages: [
          "libnss3", "libdbus-1-3", "libatk1.0-0", "libatk-bridge2.0-0", "libgbm-dev", "libasound2",
          "libxrandr2", "libxkbcommon-dev", "libxfixes3", "libxcomposite1", "libxdamage1", "libcups2",
          "libpango-1.0-0", "libcairo2", "libx11-xcb1", "fonts-liberation",
        ],
      }),
      // Only imported by the Remotion entry, which the task bundler never sees, so install it explicitly.
      additionalPackages({ packages: ["@remotion/google-fonts@4.0.551"] }),
      // Copied from packages/video by scripts/sync-video.mjs before each dev or deploy.
      additionalFiles({ files: ["./remotion-src/**"] }),
    ],
  },
});
