"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { FailedScreen } from "@popshorts/ui";
import type { VideoView } from "@popshorts/ui";
import { failedVideo } from "../lib/sample";

export function FailedClient() {
  const router = useRouter();
  const [video, setVideo] = useState<VideoView>(failedVideo);
  return (
    <FailedScreen
      video={video}
      libraryHref="/library"
      onEditLine={(id, line) =>
        setVideo((v) => ({ ...v, scenes: v.scenes.map((s) => (s.id === id ? { ...s, line } : s)) }))
      }
      onRetry={() => router.push("/making")}
    />
  );
}
