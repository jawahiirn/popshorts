const steps = [
  { name: "Script", line: "One sentence becomes scenes." },
  { name: "Voice", line: "Each scene gets narration." },
  { name: "Pictures", line: "Each scene gets a 9:16 picture." },
  { name: "Captions", line: "Three words at a time." },
  { name: "Render", line: "One MP4 to download." },
];

export default function Home() {
  return (
    <main data-story="bedtime" className="on-field min-h-screen bg-field text-paper">
      <div className="mx-auto max-w-4xl px-4 py-8 sm:px-8 sm:py-12">
        <p className="text-xl font-extrabold [font-stretch:78%]">PopShorts</p>

        <h1 className="mt-12 max-w-2xl text-display font-extrabold [font-stretch:78%]">
          PopShorts is being built.
        </h1>
        <p className="mt-4 max-w-xl text-lg font-bold">
          Type a sentence. Watch the panels fill in. Play a narrated, captioned short video.
        </p>
        <p className="mt-4 inline-block rounded-block border-3 border-paper bg-accent px-3 py-2 font-bold text-ink">
          Not open yet. There is nothing to sign up for.
        </p>

        <h2 className="mt-12 text-xl font-extrabold [font-stretch:78%]">What happens to your sentence</h2>
        <ol className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
          {steps.map((step, i) => (
            <li key={step.name} className="rounded-block border-3 border-paper p-3">
              <p className="text-sm">Step {i + 1} of {steps.length}, waiting</p>
              <p className="mt-6 text-lg font-extrabold">{step.name}</p>
              <p className="text-sm">{step.line}</p>
            </li>
          ))}
        </ol>
      </div>
    </main>
  );
}
