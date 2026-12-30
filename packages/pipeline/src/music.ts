// Background music made here, from sine waves: nothing to license and nothing to pay for.
import type { MusicMood } from "@popshorts/core";
import { pcmToWav } from "@popshorts/providers";

const RATE = 22050;

/** Notes are semitones from A3 (220 Hz). `chords` play in turn; `step` is the seconds between notes. */
const moods: Record<Exclude<MusicMood, "none">, { chords: number[][]; chordSeconds: number; step: number; ring: number; pad: number }> = {
  calm: { chords: [[3, 7, 10], [-2, 2, 5], [0, 3, 7], [-4, 0, 3]], chordSeconds: 4, step: 1, ring: 1.6, pad: 0.6 },
  bright: { chords: [[3, 7, 10], [8, 12, 15], [10, 14, 17], [8, 12, 15]], chordSeconds: 2, step: 0.25, ring: 0.2, pad: 0.25 },
  tense: { chords: [[-12, -9, -5], [-13, -9, -6], [-12, -9, -5], [-11, -8, -5]], chordSeconds: 4, step: 0.5, ring: 0.15, pad: 0.9 },
};

const hz = (semitones: number) => 220 * 2 ** (semitones / 12);

/** A mono WAV of the mood, `seconds` long, fading in and out, with its loudest point well below full scale. */
export function musicWav(mood: Exclude<MusicMood, "none">, seconds: number): Uint8Array {
  const { chords, chordSeconds, step, ring, pad } = moods[mood];
  const samples = Math.round(seconds * RATE);
  const out = new Float64Array(samples);
  for (let i = 0; i < samples; i++) {
    const t = i / RATE;
    const chord = chords[Math.floor(t / chordSeconds) % chords.length];
    // The held chord swells and settles once per chord, so changes do not click.
    const swell = Math.sin((Math.PI * (t % chordSeconds)) / chordSeconds) ** 0.5;
    let v = 0;
    for (const n of chord) v += pad * swell * Math.sin(2 * Math.PI * hz(n) * t) / chord.length;
    // One note of the chord at a time on top, dying away.
    const note = chord[Math.floor(t / step) % chord.length] + 12;
    const since = t % step;
    v += 0.5 * Math.min(1, since / 0.01) * Math.exp(-since / ring) * Math.sin(2 * Math.PI * hz(note) * since);
    out[i] = v;
  }
  const peak = out.reduce((max, v) => Math.max(max, Math.abs(v)), 0) || 1;
  const pcm = new DataView(new ArrayBuffer(samples * 2));
  for (let i = 0; i < samples; i++) {
    const fade = Math.min(1, i / RATE, (samples - 1 - i) / (1.5 * RATE));
    pcm.setInt16(i * 2, Math.round((out[i] / peak) * 0.7 * 32767 * Math.max(0, fade)), true);
  }
  return pcmToWav(new Uint8Array(pcm.buffer), RATE);
}
