import type { ErrorClass } from "@popshorts/core";
import { ProviderError } from "./types";

export type Fetch = typeof fetch;

/** Sort an HTTP status into the pipeline's error classes (architecture 4.3). */
export function classifyStatus(status: number): ErrorClass {
  if (status === 429 || status === 408 || status >= 500) return "retryable";
  if (status === 402) return "budget";
  return "config"; // 400, 401, 403, 404: a wrong key, a retired model or a request we built badly
}

/** Run a request; network failures and bad statuses become ProviderErrors. Never puts the key in a message. */
export async function send(f: Fetch, provider: string, url: string, init: RequestInit): Promise<Response> {
  let res: Response;
  try {
    res = await f(url, init);
  } catch {
    throw new ProviderError("retryable", "Could not reach the service", provider);
  }
  if (res.ok) return res;
  const body = (await res.text().catch(() => "")).slice(0, 300);
  // A moderation block is the user's wording, not our bug: they can edit it and retry.
  if (res.status === 400 && /moderation_blocked|content_policy|safety system/i.test(body)) {
    throw new ProviderError("rejected", "The safety filter turned down this request", provider);
  }
  // Out of credit or characters: waiting does not help, so say so plainly.
  if (/quota_exceeded|insufficient_quota|exceeded your current quota/i.test(body)) {
    throw new ProviderError("budget", `${provider} is out of credit`, provider);
  }
  throw new ProviderError(classifyStatus(res.status), `${provider} answered ${res.status}: ${body}`, provider);
}

export const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
