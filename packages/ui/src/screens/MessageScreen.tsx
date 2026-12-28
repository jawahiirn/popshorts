import type { ReactNode } from "react";

/** For a missing page or something that broke: what happened, and what to press. */
export function MessageScreen({ title, message, children }: { title: string; message: string; children?: ReactNode }) {
  return (
    <main data-story="bedtime" className="on-field min-h-[32rem] bg-field px-4 py-12 text-paper sm:px-8">
      <div className="mx-auto max-w-xl">
        <h1 className="text-display font-extrabold [font-stretch:80%]">{title}</h1>
        <p className="mb-7 mt-4 text-lg font-bold">{message}</p>
        <div className="flex flex-wrap gap-3">{children}</div>
      </div>
    </main>
  );
}
