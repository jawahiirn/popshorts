"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { LibraryScreen } from "@popshorts/ui";
import type { VideoView } from "@popshorts/ui";
import { deleteVideo } from "../app/actions";

function hrefFor(v: VideoView): string {
  return `/videos/${v.id}`;
}

export function LibraryClient({ initial }: { initial: VideoView[] }) {
  const router = useRouter();
  const [videos, setVideos] = useState(initial);
  const [, start] = useTransition();
  return (
    <LibraryScreen
      videos={videos}
      hrefFor={hrefFor}
      createHref="/"
      onDelete={(id) => {
        const title = videos.find((v) => v.id === id)?.title ?? "this video";
        if (!window.confirm(`Delete "${title}"? Its files are removed and this cannot be undone.`)) return;
        setVideos((all) => all.filter((v) => v.id !== id));
        start(async () => {
          await deleteVideo(id);
          router.refresh();
        });
      }}
    />
  );
}
