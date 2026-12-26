"use client";

import type { VideoView } from "../types";
import { Panel } from "../components/Panel";
import { Button, ButtonLink } from "../components/Button";

/** A failed video: what failed, what was kept, what it cost, what to press. */
export function FailedScreen({ video, onRetry, onEditLine, libraryHref }: {
  video: VideoView;
  onRetry: (sceneIndex: number) => void;
  onEditLine: (sceneId: string, line: string) => void;
  libraryHref: string;
}) {
  const failure = video.failure;
  const failedScene = failure ? video.scenes.find((s) => s.index === failure.sceneIndex) : undefined;
  return (
    <main className="mx-auto max-w-5xl px-4 py-8 sm:px-8">
      <h1 className="text-display font-extrabold [font-stretch:80%]">
        {failure ? failure.title : "Something went wrong"}
      </h1>
      <p role="alert" className="mt-2 max-w-xl">
        {failure ? failure.message : "The video stopped. What was made is saved and no credits were taken."}
      </p>
      <ol aria-label="Scenes" className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-3">
        {video.scenes.map((s) => (
          <Panel key={s.id} scene={s} style={video.style} editableLine={s.id === failedScene?.id} onEditLine={onEditLine} />
        ))}
      </ol>
      <div className="mt-6 flex flex-wrap gap-3">
        {failure ? (
          <Button tone="ink" onClick={() => onRetry(failure.sceneIndex)}>
            {failure.sceneIndex > 0 ? `Retry scene ${failure.sceneIndex}` : "Retry"}
          </Button>
        ) : null}
        <ButtonLink href={libraryHref}>Keep for later</ButtonLink>
      </div>
    </main>
  );
}
