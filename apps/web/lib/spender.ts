import "server-only";
import { emailListed, emailNamed, limitsFrom } from "@popshorts/core";
import type { Spender } from "@popshorts/pipeline";

/** What this account may spend. Accounts written out in REAL_PROVIDER_EMAILS (the owner) need no credits. */
export function spenderFor(email: string): Spender {
  const list = process.env.REAL_PROVIDER_EMAILS;
  return { limits: limitsFrom(process.env), real: emailListed(list, email), unlimited: emailNamed(list, email) };
}
