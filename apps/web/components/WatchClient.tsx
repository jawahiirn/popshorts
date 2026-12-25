"use client";

import dynamic from "next/dynamic";
import { useMemo, useRef, useState } from "react";
import type { ComponentType } from "react";
import type { PlayerRef } from "@remotion/player";
import { WatchScreen, sampleFrameSvg } from "@popshorts/ui";
import { StoryVideo, VIDEO_FPS, VIDEO_HEIGHT, VIDEO_WIDTH, sceneStarts, totalFrames } from "@popshorts/video";
import type { StoryVideoProps } from "@popshorts/video";
import { readyVideo } from "../lib/sample";

// The Remotion Player needs the browser, so it is loaded there only.
const Player = dynamic(() => import("@remotion/player").then((m) => m.Player), {
  ssr: false,
  loading: () => <div className="h-full w-full bg-ink" aria-hidden="true" />,
});

export function WatchClient() {
  const ref = useRef<PlayerRef>(null);
  const [current, setCurrent] = useState(1);
  const video = readyVideo;

  const props: StoryVideoProps = useMemo(
    () => ({
      fontFamily: "var(--font-bricolage), 'Bricolage Grotesque', sans-serif",
      scenes: video.scenes.map((s) => ({
        line: s.line,
        seconds: s.seconds ?? 5,
        imageSvg: s.sample ? sampleFrameSvg(s.sample, video.style) : undefined,
      })),
    }),
    [video],
  );

  function pick(index: number) {
    ref.current?.seekTo(sceneStarts(props.scenes)[index - 1]);
    setCurrent(index);
  }

  return (
    <WatchScreen
      video={video}
      createHref="/"
      currentScene={current}
      onPickScene={pick}
      player={
        <Player
          ref={ref}
          component={StoryVideo as unknown as ComponentType<Record<string, unknown>>}
          inputProps={props as unknown as Record<string, unknown>}
          durationInFrames={totalFrames(props.scenes)}
          compositionWidth={VIDEO_WIDTH}
          compositionHeight={VIDEO_HEIGHT}
          fps={VIDEO_FPS}
          controls
          clickToPlay
          style={{ width: "100%", height: "100%" }}
        />
      }
    />
  );
}
