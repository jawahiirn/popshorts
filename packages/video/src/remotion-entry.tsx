// Entry point for Remotion's bundler. The render task bundles this file.
import { Composition, registerRoot } from "remotion";
import { loadFont } from "@remotion/google-fonts/BricolageGrotesque";
import { loadFont as loadArabic } from "@remotion/google-fonts/NotoSansArabic";
import { loadFont as loadDevanagari } from "@remotion/google-fonts/NotoSansDevanagari";
import { StoryVideo, VIDEO_FPS, VIDEO_HEIGHT, VIDEO_WIDTH, totalFrames } from "./StoryVideo";
import type { StoryVideoProps } from "./StoryVideo";
import { fixtureScenes } from "./fixtures";

// The browser picks, letter by letter, the first font that has it: Latin, then Hindi, then Arabic.
const fontFamily = [
  loadFont("normal", { weights: ["800"], subsets: ["latin", "latin-ext"] }).fontFamily,
  loadDevanagari("normal", { weights: ["800"], subsets: ["devanagari"] }).fontFamily,
  loadArabic("normal", { weights: ["800"], subsets: ["arabic"] }).fontFamily,
  "sans-serif",
].join(", ");

const defaultProps: StoryVideoProps = { scenes: fixtureScenes(60), fontFamily };

function Root() {
  return (
    <Composition
      id="StoryVideo"
      component={StoryVideo as never}
      width={VIDEO_WIDTH}
      height={VIDEO_HEIGHT}
      fps={VIDEO_FPS}
      durationInFrames={totalFrames(defaultProps.scenes)}
      defaultProps={defaultProps as never}
      calculateMetadata={({ props }: { props: StoryVideoProps }) => ({ durationInFrames: totalFrames(props.scenes) })}
    />
  );
}

registerRoot(Root);
