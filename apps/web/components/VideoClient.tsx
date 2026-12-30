"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { FailedScreen, MakingScreen, WatchScreen } from "@popshorts/ui";
import type { VideoView } from "@popshorts/ui";
import { editCredits } from "@popshorts/core";
import { editSceneAction, getVideoViewAction, retryVideoAction } from "../app/actions";

const POLL_MS = 3000;

/** One video, whatever state it is in. Asks for status every few seconds while it is being made. */
export function VideoClient({ initial, unlimited }: { initial: VideoView; unlimited: boolean }) {
  const [video, setVideo] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const edits = useRef(new Map<number, string>());
  const videoEl = useRef<HTMLVideoElement>(null);
  const [current, setCurrent] = useState(1);
  const [editBusy, setEditBusy] = useState(false);
  const router = useRouter();

  useEffect(() => {
    if (video.status !== "making") return;
    const timer = setInterval(async () => {
      const next = await getVideoViewAction(video.id);
      if (next) setVideo(next);
      if (next && next.status !== "making") router.refresh(); // credits may have come back
    }, POLL_MS);
    return () => clearInterval(timer);
  }, [video.id, video.status, router]);

  if (video.status === "making") return <MakingScreen video={video} />;

  if (video.status === "failed") {
    return (
      <>
        <FailedScreen
          video={video}
          libraryHref="/library"
          onEditLine={(sceneId, line) => {
            const scene = video.scenes.find((s) => s.id === sceneId);
            if (scene && line.trim() !== scene.line) edits.current.set(scene.index, line);
          }}
          onRetry={async (sceneIndex) => {
            setError(null);
            const line = edits.current.get(sceneIndex);
            const res = await retryVideoAction(video.id, line === undefined ? undefined : { sceneIndex, line });
            if (!res.ok) return setError(res.error);
            edits.current.clear();
            setVideo({ ...video, status: "making", failure: undefined });
          }}
        />
        {error ? <p role="alert" className="mx-auto max-w-5xl px-4 pb-8 font-bold text-danger sm:px-8">{error}</p> : null}
      </>
    );
  }

  const starts = video.scenes.reduce<number[]>((acc, s, i) => [...acc, i === 0 ? 0 : acc[i - 1] + (video.scenes[i - 1].seconds ?? 0)], []);
  return (
    <>
      <WatchScreen
        video={video}
        createHref="/"
        currentScene={current}
        onPickScene={(index) => {
          setCurrent(index);
          if (videoEl.current) videoEl.current.currentTime = starts[index - 1] ?? 0;
        }}
        // A full navigation on purpose: the download route answers with a redirect to the file, not a page.
        // eslint-disable-next-line @next/next/no-location-assign-relative-destination
        onDownload={video.videoUrl ? () => window.location.assign(`/videos/${video.id}/download`) : undefined}
        editCost={unlimited ? "no credits needed" : `${editCredits} credit`}
        editBusy={editBusy}
        onEditScene={async (index, change) => {
          setError(null);
          setEditBusy(true);
          const res = await editSceneAction(video.id, index, change);
          setEditBusy(false);
          if (!res.ok) return setError(res.error);
          setCurrent(index);
          setVideo({ ...video, status: "making", editError: undefined });
        }}
        player={
          video.videoUrl ? (
            <video ref={videoEl} src={video.videoUrl} controls playsInline poster={video.thumbnailUrl} className="h-full w-full" />
          ) : (
            <p className="p-4 text-paper">The video file is not available right now. Try again in a moment.</p>
          )
        }
      />
      {error ? <p role="alert" className="mx-auto max-w-5xl px-4 py-4 font-bold text-danger sm:px-8">{error}</p> : null}
    </>
  );
}
