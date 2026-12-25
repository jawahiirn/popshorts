import type { ArtStyle, SampleArt } from "../types";
import { sampleFrameSvg } from "../art";

/** A picture for a scene: the real image when there is one, else a labelled sample drawing. */
export function SampleFrame({ art, style }: { art: SampleArt; style: ArtStyle }) {
  // The markup is built from fixed strings in art.ts, never from user text.
  return <div className="h-full w-full" dangerouslySetInnerHTML={{ __html: sampleFrameSvg(art, style) }} />;
}
