"use client";

import { useState } from "react";
import type { SceneView } from "../types";
import { Button } from "./Button";

export interface SceneChangeInput {
  line?: string;
  redraw?: boolean;
  picture?: string;
}

const field = "w-full resize-none rounded-block border-3 border-paper bg-paper p-2 font-bold text-ink";

/** Change one scene of a finished video: its words, or its picture. Give it `key={scene.id}`. */
export function SceneEditor({ scene, cost, busy, onChange }: {
  scene: SceneView;
  /** For example "1 credit" or "no credits needed". */
  cost: string;
  busy?: boolean;
  onChange: (change: SceneChangeInput) => void;
}) {
  const [line, setLine] = useState(scene.line);
  const [picture, setPicture] = useState("");
  const changed = line.trim().length > 1 && line.trim() !== scene.line;
  return (
    <section aria-label={`Change scene ${scene.index}`} className="mt-6 grid gap-4">
      <form
        className="grid gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (changed) onChange({ line: line.trim() });
        }}
      >
        <label className="grid gap-1 font-bold">
          Scene {scene.index} says
          <textarea dir="auto" value={line} maxLength={300} rows={3} onChange={(e) => setLine(e.target.value)} className={field} />
        </label>
        <Button type="submit" disabled={!changed || busy} className="justify-self-start disabled:opacity-60">
          Change the words, {cost}
        </Button>
      </form>
      <form
        className="grid gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          onChange({ redraw: true, picture: picture.trim() || undefined });
        }}
      >
        <label className="grid gap-1 font-bold">
          What should be different in the picture? (optional)
          <input value={picture} maxLength={200} onChange={(e) => setPicture(e.target.value)} className={`${field} min-h-12`} />
        </label>
        <Button type="submit" disabled={busy} className="justify-self-start disabled:opacity-60">
          Redraw the picture, {cost}
        </Button>
      </form>
    </section>
  );
}
