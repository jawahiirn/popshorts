import type { CSSProperties } from "react";
import { AbsoluteFill, Audio, Img, Sequence, useCurrentFrame, useVideoConfig } from "remotion";
import { activeWord, chunkAt, chunkWords, evenWordTimings } from "./captions";
import type { CaptionWord } from "./captions";

export interface VideoScene {
  line: string;
  seconds: number;
  /** Real picture, or an inline SVG for sample videos. */
  imageUrl?: string;
  imageSvg?: string;
  /** The narration for this scene, played for the scene's length. Sample videos have none. */
  audioUrl?: string;
  /** Word timings from the captions step; sample videos spread the words evenly. */
  words?: CaptionWord[];
}

export interface CaptionColors {
  ink: string;
  paper: string;
  accent: string;
}

// Mirror packages/ui tokens.css. Rendering has no CSS variables, so the values are passed in.
export const defaultCaptionColors: CaptionColors = { ink: "#141211", paper: "#ffffff", accent: "#ffd23f" };

export interface StoryVideoProps {
  scenes: VideoScene[];
  fontFamily: string;
  colors?: CaptionColors;
}

export const VIDEO_WIDTH = 1080;
export const VIDEO_HEIGHT = 1920;
export const VIDEO_FPS = 30;

export function sceneFrames(scene: VideoScene): number {
  return Math.round(scene.seconds * VIDEO_FPS);
}

/** First frame of every scene, in order. */
export function sceneStarts(scenes: VideoScene[]): number[] {
  const starts: number[] = [];
  let at = 0;
  for (const s of scenes) {
    starts.push(at);
    at += sceneFrames(s);
  }
  return starts;
}

export function totalFrames(scenes: VideoScene[]): number {
  return scenes.reduce((n, s) => n + sceneFrames(s), 0);
}

/** Arabic and Hebrew read from the right, so the words are laid out that way. */
export function isRightToLeft(words: CaptionWord[]): boolean {
  return words.some((w) => /[\u0590-\u06ff]/.test(w.text));
}

function Captions({ words, colors, fontFamily }: { words: CaptionWord[]; colors: CaptionColors; fontFamily: string }) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const chunk = chunkAt(chunkWords(words), t);
  if (!chunk) return null;
  const active = activeWord(chunk, t);
  const style: CSSProperties = {
    position: "absolute", left: 90, right: 90, top: 170, textAlign: "center", fontFamily,
    fontWeight: 800, fontStretch: "75%", fontSize: 96, lineHeight: 1.3,
    // Words wrap onto a second line instead of running off the edge.
    direction: isRightToLeft(chunk.words) ? "rtl" : "ltr",
    display: "flex", flexWrap: "wrap", justifyContent: "center", columnGap: "0.2em", rowGap: "0.1em",
  };
  return (
    <div style={style}>
      {chunk.words.map((w, i) => (
        <span
          key={i}
          style={{
            background: i === active ? colors.accent : colors.paper,
            color: colors.ink, padding: "0 0.2em", maxWidth: "100%", overflowWrap: "anywhere",
          }}
        >
          {w.text}
        </span>
      ))}
    </div>
  );
}

/** One 9:16 composition, used by the in-browser preview and, later, the render task. */
export function StoryVideo({ scenes, fontFamily, colors = defaultCaptionColors }: StoryVideoProps) {
  const starts = sceneStarts(scenes);
  return (
    <AbsoluteFill style={{ background: colors.ink }}>
      {scenes.map((scene, i) => {
        const frames = sceneFrames(scene);
        const words = scene.words ?? evenWordTimings(scene.line, 0, scene.seconds);
        return (
          <Sequence key={i} from={starts[i]} durationInFrames={frames}>
            <AbsoluteFill>
              {scene.audioUrl ? <Audio src={scene.audioUrl} /> : null}
              {scene.imageUrl ? (
                // Remotion's Img holds the frame until the picture has loaded.
                <Img src={scene.imageUrl} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
              ) : scene.imageSvg ? (
                <div style={{ width: "100%", height: "100%" }} dangerouslySetInnerHTML={{ __html: scene.imageSvg }} />
              ) : null}
              <Captions words={words} colors={colors} fontFamily={fontFamily} />
            </AbsoluteFill>
          </Sequence>
        );
      })}
    </AbsoluteFill>
  );
}
