// Who can read a story, and in which language. Pure, so the web app, the pipeline and tests share it.

/** "default" is the voice named in the settings, which videos made before the choice existed use. */
export const voiceIds = ["default", "storyteller", "reassuring", "clear", "deep", "playful"] as const;
export type VoiceId = (typeof voiceIds)[number];

/** Code to the English name the script writer is given. */
export const languageNames = { en: "English", es: "Spanish", fr: "French", de: "German", hi: "Hindi", ar: "Arabic" } as const;
export type LanguageId = keyof typeof languageNames;

export const isVoice = (v: string): v is VoiceId => (voiceIds as readonly string[]).includes(v);
export const isLanguage = (l: string): l is LanguageId => Object.hasOwn(languageNames, l);
