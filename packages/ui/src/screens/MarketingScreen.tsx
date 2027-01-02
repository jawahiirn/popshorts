"use client";

import { useEffect, useRef, useState } from "react";
import type { CSSProperties } from "react";
import { Button, ButtonLink } from "../components/Button";
import { SampleFrame } from "../components/SampleFrame";
import { artStyles, captionOptions, musicOptions, voiceOptions } from "../types";
import type { CaptionLookId, LanguageId, SampleArt } from "../types";

export interface DemoVideo {
  src: string;
  poster: string;
  title: string;
  /** The sentence that was typed to make it. */
  prompt: string;
  /** For example "Bedtime story, watercolour, 15 seconds". */
  detail: string;
}

const steps = [
  ["You say what happens", "One sentence. Pick a kind of story and a drawing style."],
  ["The script gets written", "Split into short scenes, timed to the length you chose."],
  ["Each scene is drawn", "One picture per scene, in your style."],
  ["A voice reads it", "Each scene lasts as long as its words."],
  ["You get the video", "Captions on, tall format, ready to download."],
] as const;

/** Each language in its own words, so its speakers spot it. */
const languages: Record<LanguageId, string> = { en: "English", es: "Español", fr: "Français", de: "Deutsch", hi: "हिन्दी", ar: "العربية" };

/** The caption looks as the video draws them, with the word being spoken in yellow. */
const captionLooks: Record<CaptionLookId, { place: string; word: string; spoken: string; style?: CSSProperties }> = {
  boxes: { place: "inset-x-1 top-[9%]", word: "bg-paper px-1 text-ink", spoken: "bg-accent px-1 text-ink" },
  outline: { place: "inset-x-1 top-[62%]", word: "text-paper", spoken: "text-accent", style: { WebkitTextStroke: "4px var(--color-ink)", paintOrder: "stroke fill" } },
  bar: { place: "inset-x-0 bottom-[11%] bg-ink/80 py-1", word: "text-paper", spoken: "text-accent" },
};

const sceneStrip: SampleArt[] = ["beam", "letter", "shore", "window", "signal"];

/** The signed-out front page. Its videos are real output, passed in by the app. */
export function MarketingScreen({ signInHref, privacyHref, demos, freeCredits, note }: {
  signInHref: string;
  privacyHref: string;
  demos: DemoVideo[];
  freeCredits: number;
  /** Anything a visitor should know before signing in. */
  note?: string;
}) {
  const hero = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  const [sound, setSound] = useState(false);
  const first = demos[0];

  // Play the hero by itself only for people who have not asked for less motion.
  useEffect(() => {
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (!reduce) hero.current?.play()?.catch(() => {});
  }, []);

  const cta = `Sign in to make a video, ${freeCredits} free credits`;

  return (
    <main>
      <section data-story="bedtime" className="on-field bg-field px-4 py-10 text-paper sm:px-8 sm:py-14">
        <div className="mx-auto grid max-w-5xl items-center gap-10 md:grid-cols-[1fr_auto]">
          <div>
            <h1 className="text-display font-extrabold [font-stretch:80%]">Say what happens. Watch it become a short.</h1>
            <p className="mt-6 text-xl font-bold [font-stretch:80%]">
              Tell me a story about <span className="rounded-block bg-accent px-2 text-ink">{first?.prompt ?? "a lighthouse keeper"}</span>
            </p>
            <p className="mt-4 text-lg">PopShorts writes it, draws it, reads it aloud and captions it, as a tall video you can post.</p>
            <ButtonLink href={signInHref} tone="accent" className="mt-6 text-lg shadow-press">{cta}</ButtonLink>
            {note ? <p className="mt-4 max-w-xl">{note}</p> : null}
          </div>
          {first ? (
            <figure className="mx-auto w-64">
              <video
                ref={hero}
                src={first.src}
                poster={first.poster}
                muted={!sound}
                loop
                playsInline
                preload="metadata"
                aria-label={`Sample video: ${first.title}`}
                onPlay={() => setPlaying(true)}
                onPause={() => setPlaying(false)}
                className="aspect-[9/16] w-full rounded-block border-3 border-paper bg-ink object-cover"
              />
              <figcaption className="mt-3 flex flex-wrap justify-center gap-2">
                <Button className="min-h-11 px-3" onClick={() => (playing ? hero.current?.pause() : hero.current?.play())}>
                  {playing ? "Pause" : "Play"}
                </Button>
                <Button className="min-h-11 px-3" aria-pressed={sound} onClick={() => setSound(!sound)}>
                  {sound ? "Turn sound off" : "Turn sound on"}
                </Button>
              </figcaption>
            </figure>
          ) : null}
        </div>
      </section>

      <section className="mx-auto max-w-5xl px-4 py-12 sm:px-8" aria-labelledby="how-h">
        <h2 id="how-h" className="text-2xl font-extrabold [font-stretch:80%]">One sentence in, a finished video out</h2>
        <ol className="mt-6 grid gap-3">
          {steps.map(([title, text], i) => (
            <li key={title} className="grid grid-cols-[2.75rem_1fr] items-start gap-3">
              <span aria-hidden="true" className="grid size-11 place-items-center rounded-full border-3 border-ink bg-accent font-extrabold">{i + 1}</span>
              <p>
                <span className="block font-bold">{title}</span>
                <span className="text-soft">{text}</span>
              </p>
            </li>
          ))}
        </ol>
      </section>

      {demos.length > 0 ? (
        <section className="border-y-3 border-ink bg-accent px-4 py-12 sm:px-8" aria-labelledby="made-h">
          <div className="mx-auto max-w-5xl">
            <h2 id="made-h" className="text-2xl font-extrabold [font-stretch:80%]">Made with PopShorts</h2>
            <p className="mt-2">Exactly as they came out, from the sentence under each one.</p>
            <ul className="mt-6 flex flex-wrap gap-8">
              {demos.map((d) => (
                <li key={d.src} className="w-64">
                  <video src={d.src} poster={d.poster} controls playsInline preload="none" aria-label={d.title}
                    className="aspect-[9/16] w-full rounded-block border-3 border-ink bg-ink shadow-press" />
                  <h3 className="mt-4 text-xl font-extrabold leading-tight [font-stretch:80%]">{d.title}</h3>
                  <p className="text-sm">{d.detail}</p>
                  <p className="mt-1 font-bold">“{d.prompt}”</p>
                </li>
              ))}
            </ul>
          </div>
        </section>
      ) : null}

      <section className="mx-auto grid max-w-5xl gap-8 px-4 pt-12 sm:px-8 md:grid-cols-2" aria-labelledby="sound-h">
        <div>
          <h2 id="sound-h" className="text-2xl font-extrabold [font-stretch:80%]">Pick the voice, the language and the music</h2>
          <dl className="mt-6 grid gap-4">
            <div>
              <dt className="font-bold">Read by</dt>
              {voiceOptions.map((v) => <dd key={v.value} className="text-soft first-letter:uppercase">{v.label}</dd>)}
            </div>
            <div>
              <dt className="font-bold">In</dt>
              <dd className="flex flex-wrap gap-x-4 text-soft">
                {Object.entries(languages).map(([code, name]) => <span key={code} lang={code}>{name}</span>)}
              </dd>
            </div>
            <div>
              <dt className="font-bold">With music, or without</dt>
              <dd className="text-soft first-letter:uppercase">{musicOptions.filter((m) => m.value !== "none").map((m) => m.label).join(", ")}. PopShorts makes the music itself, so there is nothing to license.</dd>
            </div>
          </dl>
        </div>
        <div>
          <h3 className="text-xl font-extrabold [font-stretch:80%]">Three caption looks</h3>
          <ul className="mt-4 grid grid-cols-3 gap-3">
            {captionOptions.map((c) => {
              const look = captionLooks[c.value];
              return (
                <li key={c.value} className="text-sm font-bold">
                  <span className="relative mb-1 block aspect-[9/16] overflow-hidden rounded-block border-3 border-ink">
                    <SampleFrame art="beam" style="watercolour" />
                    <span aria-hidden="true" style={look.style} className={`absolute flex flex-wrap justify-center gap-x-1 font-extrabold [font-stretch:75%] ${look.place}`}>
                      <span className={look.word}>something</span>
                      <span className={look.spoken}>writes</span>
                      <span className={look.word}>back</span>
                    </span>
                  </span>
                  <span className="first-letter:uppercase inline-block">{c.label}</span>
                </li>
              );
            })}
          </ul>
        </div>
      </section>

      <section className="mx-auto max-w-5xl px-4 py-12 sm:px-8" aria-labelledby="styles-h">
        <h2 id="styles-h" className="text-2xl font-extrabold [font-stretch:80%]">Five ways to draw it</h2>
        <p className="mt-2 text-soft">Sketches of each style. Your pictures are drawn for your own story.</p>
        <ul className="mt-6 grid grid-cols-3 gap-3 sm:grid-cols-5">
          {artStyles.map((s) => (
            <li key={s.value} className="text-sm font-bold">
              <span className="mb-1 block aspect-[9/16] overflow-hidden rounded-block border-3 border-ink">
                <SampleFrame art="beam" style={s.value} />
              </span>
              {s.label}
            </li>
          ))}
        </ul>
      </section>

      <section data-story="bedtime" className="bg-field px-4 py-12 text-paper sm:px-8" aria-labelledby="change-h">
        <div className="mx-auto grid max-w-5xl items-center gap-8 md:grid-cols-2">
          <div>
            <h2 id="change-h" className="text-2xl font-extrabold [font-stretch:80%]">Change one scene, keep the rest</h2>
            <p className="mt-4 text-lg">Reword a line and the voice reads it again. Or say what should be different in the picture and it is redrawn.</p>
            <p className="mt-4">Each change costs 1 credit. If one fails, your video stays as it was and the credit comes back.</p>
          </div>
          <ul aria-hidden="true" className="grid grid-cols-5 gap-2">
            {sceneStrip.map((art, i) => (
              <li key={art} className={`aspect-[4/5] overflow-hidden rounded-block border-3 ${i === 2 ? "border-accent" : "border-paper"}`}>
                <SampleFrame art={art} style="watercolour" />
              </li>
            ))}
          </ul>
        </div>
      </section>

      <footer className="flex flex-wrap items-center gap-x-6 gap-y-2 border-t-3 border-ink px-4 py-5 sm:px-8">
        <span className="font-extrabold [font-stretch:75%]">PopShorts</span>
        <span className="flex-1 text-soft">A pet project.</span>
        <a href={privacyHref} className="min-h-11 content-center font-bold underline">Privacy</a>
      </footer>
    </main>
  );
}
