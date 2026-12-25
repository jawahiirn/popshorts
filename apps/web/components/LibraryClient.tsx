"use client";

import { useState } from "react";
import { LibraryScreen } from "@popshorts/ui";
import type { VideoView } from "@popshorts/ui";
import { libraryVideos } from "../lib/sample";

function hrefFor(v: VideoView): string {
  switch (v.status) {
    case "ready": return "/watch";
    case "making": return "/making";
    case "failed": return "/failed";
  }
}

export function LibraryClient() {
  const [videos, setVideos] = useState(libraryVideos);
  return (
    <LibraryScreen
      videos={videos}
      hrefFor={hrefFor}
      createHref="/"
      onDelete={(id) => setVideos((all) => all.filter((v) => v.id !== id))}
    />
  );
}
