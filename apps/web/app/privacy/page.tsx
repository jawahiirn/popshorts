import { PrivacyScreen } from "@popshorts/ui";

export const metadata = { title: "Privacy | PopShorts" };
export const dynamic = "force-dynamic";

export default function Page() {
  return <PrivacyScreen updated="28 December 2026" contact={process.env.CONTACT_EMAIL} />;
}
