import { ButtonLink, MessageScreen } from "@popshorts/ui";

export const metadata = { title: "Not found | PopShorts" };

export default function NotFound() {
  return (
    <MessageScreen title="Nothing here" message="This page does not exist, or the video belongs to another account or was deleted.">
      <ButtonLink href="/library" tone="accent">Go to your shelf</ButtonLink>
      <ButtonLink href="/" className="border-paper bg-transparent text-paper">Front page</ButtonLink>
    </MessageScreen>
  );
}
