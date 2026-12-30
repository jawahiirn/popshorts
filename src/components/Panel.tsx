import type { ArtStyle, SceneView, StepStatus } from "../types";
import { SampleFrame } from "./SampleFrame";

interface PanelLook {
  label: string;
  frame: string; // classes for the frame when there is no picture
}

// One case per status, no default: a new status fails the type check.
function look(status: StepStatus): PanelLook {
  switch (status) {
    case "succeeded":
      return { label: "Drawn", frame: "" };
    case "running":
      return { label: "Drawing", frame: "bg-accent text-ink" };
    case "queued":
      return { label: "Up next", frame: "bg-paper text-ink" };
    case "waiting":
      return { label: "Waiting", frame: "bg-paper text-soft" };
    case "failed":
      return { label: "No picture", frame: "bg-danger text-paper" };
    case "canceled":
      return { label: "Stopped", frame: "bg-paper text-soft" };
  }
}

/** A frame above its line of narration. */
export function Panel({ scene, style, editableLine, onEditLine }: {
  scene: SceneView;
  style: ArtStyle;
  editableLine?: boolean;
  onEditLine?: (sceneId: string, line: string) => void;
}) {
  const l = look(scene.status);
  const hasPicture = scene.status === "succeeded" && (scene.imageUrl || scene.sample);
  return (
    <li className="flex flex-col overflow-hidden rounded-block border-3 border-ink bg-paper text-ink">
      <div className="aspect-[4/5] overflow-hidden">
        {hasPicture ? (
          scene.imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- plain img keeps the package free of next/image
            <img src={scene.imageUrl} alt={`Scene ${scene.index}: ${scene.line}`} className="h-full w-full object-cover" />
          ) : (
            <SampleFrame art={scene.sample!} style={style} />
          )
        ) : (
          <div className={`flex h-full flex-col justify-center p-4 ${l.frame}`}>
            <p className="text-xl font-extrabold [font-stretch:80%]">{l.label}</p>
            {scene.note ? <p className="mt-2 text-sm">{scene.note}</p> : null}
          </div>
        )}
      </div>
      <div className="flex-1 border-t-3 border-ink p-3">
        <p className="text-sm text-soft">Scene {scene.index}</p>
        {editableLine ? (
          <textarea
            aria-label={`Scene ${scene.index} wording`}
            defaultValue={scene.line}
            dir="auto"
            rows={3}
            onBlur={(e) => onEditLine?.(scene.id, e.currentTarget.value)}
            className="mt-1 w-full resize-none rounded-block border-3 border-ink bg-accent p-2 font-bold"
          />
        ) : (
          <p dir="auto" className="font-bold">{scene.line}</p>
        )}
      </div>
    </li>
  );
}
