import { evenWordTimings } from "@popshorts/core";
import type { ErrorClass, StepKind } from "@popshorts/core";
import { ProviderError } from "./types";
import type { Providers } from "./types";

/** A failure to inject: `times` failures for this step (and scene), then it works. */
export interface Fault {
  kind: StepKind;
  scene?: number;
  times: number;
  errorClass: ErrorClass;
}

const beats = [
  (t: string) => `It began with ${t}.`,
  () => "Nobody noticed at first.",
  () => "Then one small thing changed.",
  () => "Everyone had a different idea what it meant.",
  () => "Only one person kept looking closer.",
  () => "What they found was not what they expected.",
  () => "And so everything made sense at last.",
  () => "After that, nothing was quite the same.",
];

function hash(s: string): number {
  let h = 0;
  for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return h;
}

function art(prompt: string): string {
  const h = hash(prompt);
  const hue = h % 360;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 90 160" preserveAspectRatio="xMidYMid slice" role="img" aria-label="Placeholder picture">
<defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="hsl(${hue} 55% 22%)"/><stop offset="1" stop-color="hsl(${(hue + 40) % 360} 60% 55%)"/></linearGradient></defs>
<rect width="90" height="160" fill="url(#g)"/><circle cx="${20 + (h % 50)}" cy="${28 + (h % 20)}" r="9" fill="hsl(${hue} 80% 90%)"/>
<path d="M-5 120 q22 -14 45 0 t55 -4 V165 H-5Z" fill="hsl(${hue} 50% 15%)"/></svg>`;
}

/** Silent 16-bit mono WAV, so the pipeline has audio of the right length without any service. */
export function silentWav(seconds: number, rate = 8000): Uint8Array {
  const samples = Math.round(seconds * rate);
  const buf = new ArrayBuffer(44 + samples * 2);
  const v = new DataView(buf);
  const w = (o: number, s: string) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  w(0, "RIFF");
  v.setUint32(4, 36 + samples * 2, true);
  w(8, "WAVEfmt ");
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);
  v.setUint16(22, 1, true);
  v.setUint32(24, rate, true);
  v.setUint32(28, rate * 2, true);
  v.setUint16(32, 2, true);
  v.setUint16(34, 16, true);
  w(36, "data");
  v.setUint32(40, samples * 2, true);
  return new Uint8Array(buf);
}

/**
 * Providers that need no keys and cost nothing. A scene whose wording contains "FAIL" is turned down
 * by the fake image maker, like a safety filter; editing the wording fixes it. `faults` injects
 * other failures for tests.
 */
export function fakeProviders(faults: Fault[] = []): Providers {
  const left = faults.map((f) => ({ ...f }));
  const maybeFail = (kind: StepKind, scene?: number) => {
    const f = left.find((x) => x.kind === kind && (x.scene === undefined || x.scene === scene) && x.times > 0);
    if (f) {
      f.times--;
      throw new ProviderError(f.errorClass, `Injected ${f.errorClass} failure in ${kind}`, "fake");
    }
  };
  const sceneOf = (prompt: string) => Number(/^scene (\d+):/.exec(prompt)?.[1]) || undefined;

  return {
    script: {
      provider: "fake",
      model: "fake-script",
      async write(i) {
        maybeFail("script");
        const topic = i.topic.replace(/\s+/g, " ").trim();
        const title = topic.length > 48 ? `${topic.slice(0, 45).trimEnd()}...` : topic;
        return {
          title: title[0].toUpperCase() + title.slice(1),
          scenes: Array.from({ length: i.scenes }, (_, n) => {
            const line = beats[n % beats.length](topic.toLowerCase());
            return { line, imagePrompt: `scene ${n + 1}: ${line} (${i.style})` };
          }),
        };
      },
    },
    voice: {
      provider: "fake",
      model: "fake-voice",
      async speak({ text }) {
        maybeFail("voice");
        const seconds = Math.max(1.5, text.split(/\s+/).filter(Boolean).length / 2.5);
        return { audio: silentWav(seconds), mime: "audio/wav", seconds };
      },
    },
    image: {
      provider: "fake",
      model: "fake-image",
      async draw({ prompt, line }) {
        maybeFail("image", sceneOf(prompt));
        if (/fail/i.test(line)) throw new ProviderError("rejected", "The safety filter turned down this text", "fake");
        return { bytes: new TextEncoder().encode(art(prompt)), mime: "image/svg+xml" };
      },
    },
    captions: {
      provider: "fake",
      model: "fake-captions",
      async words({ text, seconds }) {
        maybeFail("captions");
        return evenWordTimings(text, 0, seconds);
      },
    },
  };
}
