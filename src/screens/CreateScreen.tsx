"use client";

import { useState } from "react";
import { artStyles, captionOptions, languageOptions, musicOptions, storyKinds, voiceOptions } from "../types";
import type { ArtStyle, CaptionLookId, CreateInput, LanguageId, MusicId, StoryKind, VoiceId } from "../types";
import { SampleFrame } from "../components/SampleFrame";
import { Button } from "../components/Button";

const lengths = [15, 30, 60] as const;
const sceneCount = { 15: 3, 30: 5, 60: 8 } as const;

const blank = "rounded-block bg-accent px-2 font-bold text-ink [font:inherit] min-h-11";

/** The create form, written as one sentence. Picking the kind of story recolours the stage. */
export function CreateScreen({ costCredits, costLabel, busy, initial, onCreate }: {
  /** One price, or the price of each length. */
  costCredits: number | Record<15 | 30 | 60, number>;
  /** Replaces "N credits" in the button, for example "free while testing". */
  costLabel?: string;
  busy?: boolean;
  initial?: Partial<CreateInput>;
  onCreate: (input: CreateInput) => void;
}) {
  const [kind, setKind] = useState<StoryKind>(initial?.kind ?? "bedtime");
  const [topic, setTopic] = useState(initial?.topic ?? "a lighthouse keeper who writes to the sea, until something writes back");
  const [seconds, setSeconds] = useState<15 | 30 | 60>(initial?.seconds ?? 30);
  const [style, setStyle] = useState<ArtStyle>(initial?.style ?? "watercolour");
  const [voice, setVoice] = useState<VoiceId>(initial?.voice ?? "storyteller");
  const [language, setLanguage] = useState<LanguageId>(initial?.language ?? "en");
  const [captions, setCaptions] = useState<CaptionLookId>(initial?.captions ?? "boxes");
  const [music, setMusic] = useState<MusicId>(initial?.music ?? "none");
  const empty = topic.trim().length === 0;
  const cost = typeof costCredits === "number" ? costCredits : costCredits[seconds];

  return (
    <main>
      <form
        data-story={kind}
        className="on-field bg-field px-4 py-8 text-paper sm:px-8 sm:py-12"
        onSubmit={(e) => {
          e.preventDefault();
          if (!empty) onCreate({ kind, topic: topic.trim(), seconds, style, voice, language, captions, music });
        }}
      >
        <h1 className="sr-only">Make a video</h1>
        <div className="mx-auto max-w-4xl text-2xl font-bold leading-snug [font-stretch:80%] sm:text-display sm:leading-snug">
          <label>
            Tell me a{" "}
            <select value={kind} onChange={(e) => setKind(e.target.value as StoryKind)} className={blank}>
              {storyKinds.map((k) => (
                <option key={k.value} value={k.value}>{k.label}</option>
              ))}
            </select>
          </label>{" "}
          <label>
            about
            <textarea
              value={topic}
              dir="auto"
              onChange={(e) => setTopic(e.target.value)}
              rows={2}
              aria-describedby="topic-help"
              className={`${blank} my-1 block w-full resize-none py-1 leading-snug`}
            />
          </label>{" "}
          <label>
            in{" "}
            <select value={seconds} onChange={(e) => setSeconds(Number(e.target.value) as 15 | 30 | 60)} className={blank}>
              {lengths.map((n) => (
                <option key={n} value={n}>{n} seconds.</option>
              ))}
            </select>
          </label>{" "}
          <label>
            Read by{" "}
            <select value={voice} onChange={(e) => setVoice(e.target.value as VoiceId)} className={blank}>
              {voiceOptions.map((v) => (
                <option key={v.value} value={v.value}>{v.label}</option>
              ))}
            </select>
          </label>{" "}
          <label>
            in{" "}
            <select value={language} onChange={(e) => setLanguage(e.target.value as LanguageId)} className={blank}>
              {languageOptions.map((l) => (
                <option key={l.value} value={l.value}>{l.label}.</option>
              ))}
            </select>
          </label>{" "}
          <label>
            With{" "}
            <select value={captions} onChange={(e) => setCaptions(e.target.value as CaptionLookId)} className={blank}>
              {captionOptions.map((c) => (
                <option key={c.value} value={c.value}>{c.label}</option>
              ))}
            </select>{" "}
            captions
          </label>{" "}
          <label>
            and{" "}
            <select value={music} onChange={(e) => setMusic(e.target.value as MusicId)} className={blank}>
              {musicOptions.map((m) => (
                <option key={m.value} value={m.value}>{m.label}</option>
              ))}
            </select>{" "}
            music.
          </label>
        </div>
        <div className="mx-auto mt-6 flex max-w-4xl flex-wrap items-center justify-between gap-4">
          <p id="topic-help">
            {empty ? "Say what it is about first." : `${sceneCount[seconds]} scenes, narrated and captioned`}
          </p>
          <Button type="submit" tone="accent" disabled={empty || busy} className="min-h-14 text-lg disabled:opacity-60">
            {busy ? "Starting" : `Make video, ${costLabel ?? `${cost} credits`}`}
          </Button>
        </div>
      </form>

      <section className="mx-auto max-w-4xl px-4 pb-12 pt-6 sm:px-8" aria-labelledby="style-h">
        <h2 id="style-h" className="mb-3 text-lg font-bold">Drawn like this</h2>
        <ul className="grid grid-cols-3 gap-3 sm:grid-cols-5">
          {artStyles.map((s) => {
            const chosen = s.value === style;
            return (
              <li key={s.value}>
                <button
                  type="button"
                  aria-pressed={chosen}
                  onClick={() => setStyle(s.value)}
                  className="block w-full text-left text-sm font-bold"
                >
                  <span className={`mb-1 block aspect-[9/16] overflow-hidden rounded-block border-3 ${chosen ? "border-accent outline-3 outline-offset-2 outline-ink" : "border-ink"}`}>
                    <SampleFrame art="beam" style={s.value} />
                  </span>
                  {s.label}
                  {chosen ? <span className="block font-normal text-soft">Chosen</span> : null}
                </button>
              </li>
            );
          })}
        </ul>
      </section>
    </main>
  );
}
