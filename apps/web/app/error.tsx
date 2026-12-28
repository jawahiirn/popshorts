"use client";

import { Button, ButtonLink, MessageScreen } from "@popshorts/ui";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <MessageScreen title="Something broke" message="That did not work. Videos you have already made are safe. Try again.">
      <Button tone="accent" onClick={reset}>Try again</Button>
      <ButtonLink href="/" className="border-paper bg-transparent text-paper">Front page</ButtonLink>
    </MessageScreen>
  );
}
