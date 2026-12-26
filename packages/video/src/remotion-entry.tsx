// Entry point for Remotion's bundler. The render task bundles this file.
import { Composition, registerRoot } from "remotion";
import { loadFont } from "@remotion/google-fonts/BricolageGrotesque";
import { StoryVideo, VIDEO_FPS, VIDEO_HEIGHT, VIDEO_WIDTH, totalFrames } from "./StoryVideo";
import type { StoryVideoProps } from "./StoryVideo";
import { fixtureScenes } from "./fixtures";

const { fontFamily } = loadFont("normal", { weights: ["800"], subsets: ["latin"] });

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
