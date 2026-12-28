import type { ReactNode } from "react";

function Part({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-8">
      <h2 className="text-xl font-extrabold [font-stretch:80%]">{title}</h2>
      <div className="mt-2 grid gap-2">{children}</div>
    </section>
  );
}

export function PrivacyScreen({ updated, contact }: {
  updated: string;
  /** An address to write to, when the owner has set one. */
  contact?: string;
}) {
  return (
    <main className="mx-auto max-w-2xl px-4 py-10 sm:px-8">
      <h1 className="text-display font-extrabold [font-stretch:80%]">Privacy</h1>
      <p className="mt-2 text-soft">Last changed {updated}. PopShorts is a pet project run by one person.</p>
      <Part title="What is kept">
        <p>From Google or GitHub: your name, email address and picture. Nothing else from those accounts, and no password.</p>
        <p>What you make: the sentence you typed, the script, pictures, voice recordings, captions and finished videos, and a record of the credits used.</p>
        <p>For each sign-in: a cookie that keeps you signed in, and the internet address and browser it came from. There are no advertising or tracking cookies.</p>
      </Part>
      <Part title="Who else handles it">
        <p>Netlify runs the site, Neon holds the database, Cloudflare stores the files and Trigger.dev makes the videos.</p>
        <p>When real AI is used for your video, your sentence and the script go to OpenAI, which writes and draws, and the script goes to ElevenLabs, which reads it aloud. Do not type anything private.</p>
        <p>Nothing is sold or given to anyone else.</p>
      </Part>
      <Part title="How long, and how to remove it">
        <p>Your videos stay until you delete them. Delete on your shelf removes the video, its script and its files.</p>
        <p>Weekly backups of the database, without your sign-in tokens, are kept for up to eight weeks.</p>
        <p>
          To have your account and everything in it removed,{" "}
          {contact ? <>write to <a href={`mailto:${contact}`} className="font-bold underline">{contact}</a>.</> : "ask the person who gave you this site's address."}
        </p>
      </Part>
    </main>
  );
}
