import "server-only";

/** Which parts of the server are set up. Names only; never values. */
export function config() {
  const providers = {
    google: Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET),
    github: Boolean(process.env.GITHUB_CLIENT_ID && process.env.GITHUB_CLIENT_SECRET),
  };
  const missing = ["DATABASE_URL", "BETTER_AUTH_SECRET"].filter((k) => !process.env[k]);
  return { ready: missing.length === 0 && (providers.google || providers.github), missing, providers };
}
