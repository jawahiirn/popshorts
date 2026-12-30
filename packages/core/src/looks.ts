// How the captions look and what plays under the voice. Pure, so the web app, pipeline and video share it.

export const captionLooks = ["boxes", "outline", "bar"] as const;
export type CaptionLook = (typeof captionLooks)[number];

export const musicMoods = ["none", "calm", "bright", "tense"] as const;
export type MusicMood = (typeof musicMoods)[number];

export const isCaptionLook = (v: string): v is CaptionLook => (captionLooks as readonly string[]).includes(v);
export const isMusicMood = (v: string): v is MusicMood => (musicMoods as readonly string[]).includes(v);
