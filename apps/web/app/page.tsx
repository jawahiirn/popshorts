import { CreateClient } from "../components/CreateClient";
import { requireUser } from "../lib/session";
import { spenderFor } from "../lib/spender";

export const metadata = { title: "Make a video | PopShorts" };
export const dynamic = "force-dynamic";

export default async function Page() {
  const user = await requireUser();
  return <CreateClient unlimited={spenderFor(user.email).unlimited} />;
}
