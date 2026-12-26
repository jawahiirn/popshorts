import "server-only";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getAuth } from "./auth";
import { config } from "./config";

export interface SessionUser {
  id: string;
  name: string;
  email: string;
}

export async function getUser(): Promise<SessionUser | null> {
  if (!config().ready) return null;
  const session = await getAuth().api.getSession({ headers: await headers() });
  return session ? { id: session.user.id, name: session.user.name, email: session.user.email } : null;
}

/** The signed-in user, or a redirect to the sign-in page. Every page and action that touches data starts here. */
export async function requireUser(): Promise<SessionUser> {
  const user = await getUser();
  if (!user) redirect("/sign-in");
  return user;
}
