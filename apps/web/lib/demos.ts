import type { DemoVideo } from "@popshorts/ui";

/** Real output of the pipeline, shown on the front page. Files are in public/demo. */
export const demos: DemoVideo[] = [
  {
    src: "/demo/sea.mp4",
    poster: "/demo/sea.jpg",
    title: "The Sea's Reply",
    prompt: "a lighthouse keeper who writes to the sea, until something writes back",
    detail: "Bedtime story, watercolour, 15 seconds",
  },
  {
    src: "/demo/cat.mp4",
    poster: "/demo/cat.jpg",
    title: "Purrfect Candidate",
    prompt: "my cat, who has applied for a job and somehow got an interview",
    detail: "Comedy, cartoon, 15 seconds",
  },
];
