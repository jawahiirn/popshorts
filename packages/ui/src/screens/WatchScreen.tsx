import type { ReactNode } from "react";
import type { VideoView } from "../types";
import { storyKinds, artStyles, languageOptions } from "../types";
import { Button, ButtonLink } from "../components/Button";
import { SampleFrame } from "../components/SampleFrame";
import { SceneEditor } from "../components/SceneEditor";
import type { SceneChangeInput } from "../components/SceneEditor";

/** The player is a slot: the web app puts the Remotion Player in it. */
export function WatchScreen({ video, player, onDownload, createHref, currentScene, onPickScene, onEditScene, editCost = "1 credit", editBusy }: {
  video: VideoView;
  player: ReactNode;
  onDownload?: () => void;
  createHref: string;
  currentScene?: number;
  onPickScene?: (index: number) => void;
  /** When given, the picked scene can be changed. */
  onEditScene?: (index: number, change: SceneChangeInput) => void;
  editCost?: string;
  editBusy?: boolean;
}) {
  const kind = storyKinds.find((k) => k.value === video.kind)?.label ?? video.kind;
  const style = artStyles.find((s) => s.value === video.style)?.label.toLowerCase() ?? video.style;
  const language = video.language && video.language !== "en" ? languageOptions.find((l) => l.value === video.language)?.label : undefined;
  const picked = video.scenes.find((s) => s.index === currentScene);
  return (
    <main data-story={video.kind} className="on-field bg-field px-4 py-8 text-paper sm:px-8 sm:py-12">
      <div className="mx-auto grid max-w-5xl items-start gap-8 md:grid-cols-[22rem_1fr]">
        <div className="mx-auto aspect-[9/16] w-full max-w-64 overflow-hidden rounded-block border-3 border-paper bg-ink md:max-w-none">{player}</div>
        <div>
          <h1 dir="auto" className="text-display font-extrabold [font-stretch:80%]">{video.title}</h1>
          <p className="mt-2">{kind[0].toUpperCase() + kind.slice(1)}, {style}, {video.seconds} seconds{language ? `, in ${language}` : ""}.</p>
          {video.editError ? <p role="alert" className="mt-4 rounded-block bg-paper p-3 font-bold text-ink">{video.editError}</p> : null}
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
          {onEditScene && picked ? (
            <SceneEditor key={`${picked.id}:${picked.line}`} scene={picked} cost={editCost} busy={editBusy} onChange={(change) => onEditScene(picked.index, change)} />
          ) : null}
        </div>
      </div>
    </main>
  );
}
