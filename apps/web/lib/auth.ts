import "server-only";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { schema } from "@popshorts/db";
import { getDb } from "./db";

type Auth = ReturnType<typeof create>;
let auth: Auth | undefined;

function create() {
  const google = process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET
    ? { google: { clientId: process.env.GOOGLE_CLIENT_ID, clientSecret: process.env.GOOGLE_CLIENT_SECRET } }
    : {};
  const github = process.env.GITHUB_CLIENT_ID && process.env.GITHUB_CLIENT_SECRET
    ? { github: { clientId: process.env.GITHUB_CLIENT_ID, clientSecret: process.env.GITHUB_CLIENT_SECRET } }
    : {};
  return betterAuth({
    // Netlify sets URL to the site's address; set BETTER_AUTH_URL to override.
    baseURL: process.env.BETTER_AUTH_URL ?? process.env.URL,
    secret: process.env.BETTER_AUTH_SECRET,
    database: drizzleAdapter(getDb(), { provider: "pg", schema }),
    socialProviders: { ...google, ...github },
    plugins: [nextCookies()],
  });
}

/** Created on first use, so a build with no environment still works. */
export function getAuth(): Auth {
  auth ??= create();
  return auth;
}
