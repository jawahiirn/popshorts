// What a video costs and how much may be spent. Pure, so the web app and tests share it.
import { sceneCountFor } from "./steps";
import type { Seconds } from "./steps";

/** Credits per video, by length. */
export const videoCredits: Record<Seconds, number> = { 15: 5, 30: 10, 60: 20 };

/** Credits to change the words or redraw the picture of one scene. */
export const editCredits = 1;

export interface Limits {
  /** Credits every account starts with. */
  freeCredits: number;
  /** Estimated US dollars all accounts together may spend in one day (UTC). */
  dailyCapUsd: number;
  /** Videos one account may start in an hour, retries included. */
  videosPerHour: number;
  /** Scene changes one account may start in an hour. */
  editsPerHour: number;
}

export const defaultLimits: Limits = { freeCredits: 30, dailyCapUsd: 1, videosPerHour: 6, editsPerHour: 20 };

/** Limits from FREE_CREDITS, DAILY_SPEND_CAP_USD and VIDEOS_PER_HOUR; anything unset or odd uses the default. */
export function limitsFrom(env: Record<string, string | undefined>): Limits {
  const read = (value: string | undefined, fallback: number) => {
    const n = Number(value);
    return value?.trim() && Number.isFinite(n) && n >= 0 ? n : fallback;
  };
  return {
    freeCredits: Math.floor(read(env.FREE_CREDITS, defaultLimits.freeCredits)),
    dailyCapUsd: read(env.DAILY_SPEND_CAP_USD, defaultLimits.dailyCapUsd),
    videosPerHour: Math.floor(read(env.VIDEOS_PER_HOUR, defaultLimits.videosPerHour)),
    editsPerHour: Math.floor(read(env.EDITS_PER_HOUR, defaultLimits.editsPerHour)),
  };
}

/**
 * A deliberately high guess at what one video costs the owner, used only for the daily cap: AI calls
 * (real videos) plus render time.
 */
export function estimateCostUsd(seconds: Seconds, real: boolean): number {
  const scenes = sceneCountFor[seconds];
  return Math.round((real ? 0.03 + scenes * 0.035 : 0.02 + scenes * 0.004) * 1000) / 1000;
}

/** The same high guess for one scene change: at most a voice and a picture, then the render again. */
export function estimateEditCostUsd(real: boolean): number {
  return real ? 0.06 : 0.02;
}
