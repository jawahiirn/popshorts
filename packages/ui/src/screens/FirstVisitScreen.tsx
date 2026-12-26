import { ButtonLink } from "../components/Button";

export function FirstVisitScreen({ createHref, freeCredits, costCredits, note }: {
  createHref: string;
  freeCredits: number;
  costCredits: number;
  /** Replaces the credits line, for example while credits do not exist yet. */
  note?: string;
}) {
  return (
    <main data-story="bedtime" className="on-field min-h-[32rem] bg-field px-4 py-12 text-paper sm:px-8">
      <div className="mx-auto max-w-xl">
        <h1 className="text-display font-extrabold [font-stretch:80%]">Your shelf is empty</h1>
        <p className="mb-7 mt-4 text-lg font-bold">
          Finish one sentence and get back a short video: drawn scenes, a voice telling it, and captions.
        </p>
        <ButtonLink href={createHref} tone="accent">Tell your first story</ButtonLink>
        <p className="mt-4">{note ?? `${freeCredits} credits, enough for ${Math.floor(freeCredits / costCredits)} videos`}</p>
      </div>
    </main>
  );
}
