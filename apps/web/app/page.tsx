import { CreateClient } from "../components/CreateClient";
import { requireUser } from "../lib/session";

export const metadata = { title: "Make a video | PopShorts" };
export const dynamic = "force-dynamic";

export default async function Page() {
  await requireUser();
  return <CreateClient />;
}
