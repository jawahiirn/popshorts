"use client";

import type { VideoView } from "../types";
import { Button, ButtonLink } from "../components/Button";
import { SampleFrame } from "../components/SampleFrame";

function statusLine(v: VideoView): string {
  switch (v.status) {
    case "ready": return `Ready, ${v.seconds} s, ${v.createdLabel}`;
    case "making": return `Making, started ${v.createdLabel}`;
    case "failed": return `Failed, ${v.createdLabel}`;
  }
}

/** Posters: title, date, status and actions. */
export function LibraryScreen({ videos, hrefFor, onDelete, createHref }: {
  videos: VideoView[];
  hrefFor: (v: VideoView) => string;
  onDelete: (id: string) => void;
  createHref: string;
}) {
  return (
    <main className="mx-auto max-w-5xl px-4 py-8 sm:px-8">
      <h1 className="text-display font-extrabold [font-stretch:80%]">Your shelf</h1>
      {videos.length === 0 ? (
        <p className="mt-4">Nothing here. <a href={createHref} className="font-bold underline">Make a video</a>.</p>
      ) : (
        <ul className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
          {videos.map((v) => {
            const lead = v.scenes.find((s) => s.sample && s.status === "succeeded") ?? v.scenes[0];
            const failed = v.status === "failed";
            return (
              <li key={v.id}>
                <article>
                  <div className="aspect-[4/5] overflow-hidden rounded-block border-3 border-ink">
                    {v.status === "ready" && v.thumbnailUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element -- plain img keeps the package free of next/image
                      <img src={v.thumbnailUrl} alt="" className="h-full w-full object-cover" />
                    ) : v.status === "ready" && lead?.sample ? (
                      <SampleFrame art={lead.sample} style={v.style} />
                    ) : (
                      <div className={`flex h-full flex-col justify-center p-3 ${failed ? "bg-danger text-paper" : "bg-accent text-ink"}`}>
                        <p className="text-xl font-extrabold [font-stretch:80%]">{failed ? "Failed" : "Drawing"}</p>
                        {failed && v.failure ? <p className="mt-1 text-sm">{v.failure.title}.</p> : null}
                      </div>
                    )}
                  </div>
                  <h2 className="mt-2 text-xl font-extrabold leading-tight [font-stretch:80%]">{v.title}</h2>
                  <p className="text-sm text-soft">{statusLine(v)}</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <ButtonLink href={hrefFor(v)} className="min-h-11 px-3">
                      {v.status === "ready" ? "Watch" : failed ? "Retry" : "Follow"}
                    </ButtonLink>
                    {v.status !== "making" ? (
                      <Button className="min-h-11 px-3" onClick={() => onDelete(v.id)} aria-label={`Delete ${v.title}`}>Delete</Button>
                    ) : null}
                  </div>
                </article>
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}
