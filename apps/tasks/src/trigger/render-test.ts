import { readFileSync, statSync, readFileSync as read } from "node:fs";
import os from "node:os";
import path from "node:path";
import { logger, task } from "@trigger.dev/sdk";
import { bundle } from "@remotion/bundler";
import { ensureBrowser, renderMedia, selectComposition } from "@remotion/renderer";
import { GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

const REQUIRED = ["R2_ACCOUNT_ID", "R2_ACCESS_KEY_ID", "R2_SECRET_ACCESS_KEY", "R2_BUCKET"] as const;

function r2() {
  const missing = REQUIRED.filter((k) => !process.env[k]);
  if (missing.length) throw new Error(`Missing environment variables: ${missing.join(", ")}`); // names only
  const client = new S3Client({
    region: "auto",
    endpoint: `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
    credentials: { accessKeyId: process.env.R2_ACCESS_KEY_ID!, secretAccessKey: process.env.R2_SECRET_ACCESS_KEY! },
  });
  return { client, bucket: process.env.R2_BUCKET! };
}

function cgroupPeakMb(): number | null {
  for (const f of ["/sys/fs/cgroup/memory.peak", "/sys/fs/cgroup/memory/memory.max_usage_in_bytes"]) {
    try {
      return Math.round(Number(read(f, "utf8").trim()) / 1024 / 1024);
    } catch {
      /* not available */
    }
  }
  return null;
}

/** Phase 1: render a fixed 9:16 story with Remotion inside a task, save it to R2, record what it cost. */
export const renderTest = task({
  id: "render-test",
  machine: "medium-2x",
  maxDuration: 1500,
  retry: { maxAttempts: 1 },
  run: async (payload: { seconds?: number }) => {
    const seconds = payload.seconds ?? 60;
    const t0 = Date.now();
    const { client, bucket } = r2();
    let peakRss = 0;
    const poll = setInterval(() => {
      peakRss = Math.max(peakRss, process.memoryUsage().rss);
    }, 500);

    try {
      const browser = await ensureBrowser();
      const tBrowser = Date.now();
      logger.log("browser ready", { ms: tBrowser - t0, status: String(browser.type) });

      const entry = path.join(process.cwd(), "remotion-src", "remotion-entry.tsx");
      const serveUrl = await bundle({ entryPoint: entry });
      const tBundle = Date.now();
      logger.log("bundled", { ms: tBundle - tBrowser });

      const { fixtureScenes } = await import("../../remotion-src/fixtures");
      const inputProps = { scenes: fixtureScenes(seconds) };
      const composition = await selectComposition({ serveUrl, id: "StoryVideo", inputProps });
      const output = path.join(os.tmpdir(), `render-test-${Date.now()}.mp4`);
      let lastLogged = -1;
      await renderMedia({
        composition,
        serveUrl,
        codec: "h264",
        outputLocation: output,
        inputProps,
        onProgress: ({ progress }) => {
          const pct = Math.floor(progress * 10) * 10;
          if (pct !== lastLogged) {
            lastLogged = pct;
            logger.log(`render ${pct}%`);
          }
        },
      });
      const tRender = Date.now();
      const bytes = statSync(output).size;

      const key = `render-tests/${new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-")}-${seconds}s.mp4`;
      await client.send(new PutObjectCommand({ Bucket: bucket, Key: key, Body: readFileSync(output), ContentType: "video/mp4" }));
      const tUpload = Date.now();
      // A short-lived link to play it; the bucket itself stays private.
      const url = await getSignedUrl(client, new GetObjectCommand({ Bucket: bucket, Key: key }), { expiresIn: 3600 });

      return {
        seconds,
        frames: composition.durationInFrames,
        mp4Mb: Math.round((bytes / 1024 / 1024) * 10) / 10,
        key,
        timingsSec: {
          browser: (tBrowser - t0) / 1000,
          bundle: (tBundle - tBrowser) / 1000,
          render: (tRender - tBundle) / 1000,
          upload: (tUpload - tRender) / 1000,
          total: (tUpload - t0) / 1000,
        },
        machine: { cpus: os.cpus().length, totalMemMb: Math.round(os.totalmem() / 1024 / 1024), platform: `${os.platform()} ${os.release()}` },
        peakRssMb: Math.round(peakRss / 1024 / 1024),
        cgroupPeakMb: cgroupPeakMb(),
        playUrlValidFor: "1 hour",
        playUrl: url,
      };
    } finally {
      clearInterval(poll);
    }
  },
});
