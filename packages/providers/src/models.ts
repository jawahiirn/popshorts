import { emailListed } from "@popshorts/core";
import type { Fetch } from "./http";
import { elevenlabsVoice } from "./elevenlabs";
import { evenCaptions, openaiImage, openaiScript } from "./openai";
import { fakeProviders } from "./fake";
import type { Providers } from "./types";

/** Defaults live here, never any keys. Each can be overridden by an environment variable (architecture 5). */
export const defaultModels = {
  script: "gpt-6-luna",
  elevenlabsModel: "eleven_multilingual_v2",
  elevenlabsVoice: "21m00Tcm4TlvDq8ikWAM",
  image: "gpt-image-2.6-flare",
} as const;

export interface ProviderEnv {
  OPENAI_API_KEY?: string;
  OPENAI_SCRIPT_MODEL?: string;
  OPENAI_IMAGE_MODEL?: string;
  /** Makes the voice, with real word timings. Required: OpenAI's speech models shut down 2027-01-06. */
  ELEVENLABS_API_KEY?: string;
  ELEVENLABS_MODEL?: string;
  ELEVENLABS_VOICE_ID?: string;
}

/** Which keys are missing for a real run; empty means real providers can be built. */
export function missingKeys(env: ProviderEnv): string[] {
  return (["OPENAI_API_KEY", "ELEVENLABS_API_KEY"] as const).filter((k) => !env[k]);
}

export function realProviders(env: ProviderEnv, f: Fetch = fetch): Providers {
  const missing = missingKeys(env);
  if (missing.length) throw new Error(`Missing ${missing.join(", ")}`);
  const key = env.OPENAI_API_KEY!;
  return {
    script: openaiScript(f, key, env.OPENAI_SCRIPT_MODEL || defaultModels.script),
    voice: elevenlabsVoice(f, env.ELEVENLABS_API_KEY!, env.ELEVENLABS_MODEL || defaultModels.elevenlabsModel, env.ELEVENLABS_VOICE_ID || defaultModels.elevenlabsVoice),
    image: openaiImage(f, key, env.OPENAI_IMAGE_MODEL || defaultModels.image),
    captions: evenCaptions(),
  };
}

/**
 * Real providers only for listed owner emails (phase 5 is the owner's account only) and only when both keys
 * exist; everyone else, and any run without both, gets the fakes.
 */
export function chooseProviders(env: ProviderEnv & { REAL_PROVIDER_EMAILS?: string }, ownerEmail: string, f: Fetch = fetch): Providers {
  if (emailListed(env.REAL_PROVIDER_EMAILS, ownerEmail) && missingKeys(env).length === 0) return realProviders(env, f);
  return fakeProviders();
}
