import type { VideoScene } from "./StoryVideo";

const lines = [
  "Every night, old Amaro wrote one letter and gave it to the sea.",
  "He never signed them. He never expected a reply.",
  "One winter, the tide brought back a bottle that was not his.",
  "Inside, in a child's hand: are you the light I see?",
  "So that night, Amaro blinked the lamp twice.",
  "Far away, a small boat answered with a lantern.",
];

function art(i: number): string {
  const hue = (i * 47) % 360;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 90 160" preserveAspectRatio="xMidYMid slice">
<defs><linearGradient id="g${i}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="hsl(${hue} 55% 22%)"/><stop offset="1" stop-color="hsl(${(hue + 40) % 360} 60% 55%)"/></linearGradient></defs>
<rect width="90" height="160" fill="url(#g${i})"/>
<circle cx="${20 + ((i * 17) % 50)}" cy="${28 + ((i * 11) % 20)}" r="9" fill="hsl(${hue} 80% 90%)"/>
<path d="M-5 120 q22 -14 45 0 t55 -4 V165 H-5Z" fill="hsl(${hue} 50% 15%)"/></svg>`;
}

/** A fixed story of `totalSeconds`, in 6-second scenes, for render tests. No audio. */
export function fixtureScenes(totalSeconds = 60): VideoScene[] {
  const count = Math.max(1, Math.round(totalSeconds / 6));
  const each = totalSeconds / count;
  return Array.from({ length: count }, (_, i) => ({
    line: lines[i % lines.length],
    seconds: each,
    imageSvg: art(i),
  }));
}
