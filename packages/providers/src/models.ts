import { evenCaptions, geminiScript, geminiVoice } from "./gemini";
import type { Fetch } from "./http";
import { replicateImage } from "./replicate";
import { fakeProviders } from "./fake";
import type { Providers } from "./types";

/** Defaults live here, never any keys. Change a model by editing this object (architecture 5). */
export const models = {
  script: { provider: "google", model: "gemini-3.5-flash-lite" },
  voice: { provider: "google", model: "gemini-3.8-flash-lite-tts", voice: "Kore" },
  image: { provider: "replicate", model: "black-forest-labs/flux-schnell" },
} as const;

export interface ProviderEnv {
  GEMINI_API_KEY?: string;
  REPLICATE_API_TOKEN?: string;
}

/** Which keys are missing for a real run; empty means real providers can be built. */
export function missingKeys(env: ProviderEnv): string[] {
  return (["GEMINI_API_KEY", "REPLICATE_API_TOKEN"] as const).filter((k) => !env[k]);
}

export function realProviders(env: ProviderEnv, f: Fetch = fetch): Providers {
  const missing = missingKeys(env);
  if (missing.length) throw new Error(`Missing ${missing.join(", ")}`);
  return {
    script: geminiScript(f, env.GEMINI_API_KEY!, models.script.model),
    voice: geminiVoice(f, env.GEMINI_API_KEY!, models.voice.model, models.voice.voice),
    image: replicateImage(f, env.REPLICATE_API_TOKEN!, models.image.model),
    captions: evenCaptions(),
  };
}

/**
 * Real providers only for listed owner emails (phase 5 is the owner's account only) and only when both
 * keys exist; everyone else, and any run without keys, gets the fakes.
 */
export function chooseProviders(env: ProviderEnv & { REAL_PROVIDER_EMAILS?: string }, ownerEmail: string, f: Fetch = fetch): Providers {
  const allowed = (env.REAL_PROVIDER_EMAILS ?? "").split(",").map((e) => e.trim().toLowerCase()).filter(Boolean);
  if (allowed.includes(ownerEmail.toLowerCase()) && missingKeys(env).length === 0) return realProviders(env, f);
  return fakeProviders();
}
