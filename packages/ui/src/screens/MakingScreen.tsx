import type { StepStatus, VideoView } from "../types";
import { stepLabels } from "../types";
import { Panel } from "../components/Panel";

function word(status: StepStatus): string {
  switch (status) {
    case "succeeded": return "done";
    case "running": return "working";
    case "queued": return "next";
    case "waiting": return "waiting";
    case "failed": return "failed";
    case "canceled": return "stopped";
  }
}

/** Progress: the scenes as panels, plus the real steps. No invented percentage. */
export function MakingScreen({ video }: { video: VideoView }) {
  const drawing = video.scenes.find((s) => s.status === "running");
  const heading = drawing ? `Drawing scene ${drawing.index} of ${video.scenes.length}` : "Putting it together";
  return (
    <main className="mx-auto max-w-5xl px-4 py-8 sm:px-8">
      <h1 className="text-display font-extrabold [font-stretch:80%]">{heading}</h1>
      <p className="mt-2 max-w-xl text-soft">{video.title}. You can close this page and come back.</p>
      <div className="mt-6 grid gap-4 md:grid-cols-[1fr_14rem]">
        <ol aria-label="Scenes" className="grid grid-cols-2 gap-3 md:grid-cols-3">
          {video.scenes.map((s) => (
            <Panel key={s.id} scene={s} style={video.style} />
          ))}
        </ol>
        <section aria-label="Steps" className="h-fit rounded-block border-3 border-ink p-3">
          <h2 className="font-bold">Steps</h2>
          <ul className="mt-2 grid gap-1">
            {video.steps.map((step) => (
              <li key={step.kind} className={step.status === "succeeded" || step.status === "running" ? "" : "text-soft"}>
                {stepLabels[step.kind]}, {step.detail ?? word(step.status)}
              </li>
            ))}
          </ul>
        </section>
      </div>
    </main>
  );
}
