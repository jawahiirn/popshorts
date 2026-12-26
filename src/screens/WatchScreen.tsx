import type { ReactNode } from "react";
import type { VideoView } from "../types";
import { storyKinds, artStyles } from "../types";
import { Button, ButtonLink } from "../components/Button";
import { SampleFrame } from "../components/SampleFrame";

/** The player is a slot: the web app puts the Remotion Player in it. */
export function WatchScreen({ video, player, onDownload, createHref, currentScene, onPickScene }: {
  video: VideoView;
  player: ReactNode;
  onDownload?: () => void;
  createHref: string;
  currentScene?: number;
  onPickScene?: (index: number) => void;
}) {
  const kind = storyKinds.find((k) => k.value === video.kind)?.label ?? video.kind;
  const style = artStyles.find((s) => s.value === video.style)?.label.toLowerCase() ?? video.style;
  return (
    <main data-story={video.kind} className="on-field bg-field px-4 py-8 text-paper sm:px-8 sm:py-12">
      <div className="mx-auto grid max-w-5xl items-center gap-8 md:grid-cols-[22rem_1fr]">
        <div className="mx-auto aspect-[9/16] w-full max-w-64 overflow-hidden rounded-block border-3 border-paper bg-ink md:max-w-none">{player}</div>
        <div>
          <h1 className="text-display font-extrabold [font-stretch:80%]">{video.title}</h1>
          <p className="mt-2">{kind[0].toUpperCase() + kind.slice(1)}, {style}, {video.seconds} seconds.</p>
          <div className="mt-6 flex flex-wrap gap-3">
            {onDownload ? <Button tone="accent" onClick={onDownload}>Download MP4</Button> : null}
            <ButtonLink href={createHref} className="border-paper bg-transparent text-paper">Make another</ButtonLink>
          </div>
          <ul aria-label="Scenes" className="mt-8 grid grid-cols-5 gap-2">
            {video.scenes.map((s) => (
              <li key={s.id}>
                <button
                  type="button"
                  aria-label={`Scene ${s.index}`}
                  aria-pressed={currentScene === s.index}
                  onClick={() => onPickScene?.(s.index)}
                  className={`block aspect-[4/5] min-h-11 w-full overflow-hidden rounded-block border-3 ${currentScene === s.index ? "border-accent" : "border-paper"}`}
                >
                  {s.imageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element -- plain img keeps the package free of next/image
                    <img src={s.imageUrl} alt="" className="h-full w-full object-cover" />
                  ) : s.sample ? (
                    <SampleFrame art={s.sample} style={video.style} />
                  ) : null}
                </button>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </main>
  );
}
