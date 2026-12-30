# Environment variables

Secrets are never committed, and none is named `NEXT_PUBLIC_`. Set them in each service's own settings page; `.env.local` (gitignored) is for running things on your machine.

| Variable | Netlify (web) | Trigger.dev (Prod and Dev) | `.env.local` | Where it comes from |
|---|---|---|---|---|
| `DATABASE_URL` | yes | yes | yes (to migrate) | Neon: Connect, pooled connection string |
| `BETTER_AUTH_SECRET` | yes | | | Any random string of 32+ characters you generate, for example `openssl rand -base64 32` |
| `BETTER_AUTH_URL` | optional | | | `https://popshorts.netlify.app`; Netlify's own `URL` is used if unset |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | yes | | | Google Cloud Console, OAuth client (Web). Redirect URI: `https://popshorts.netlify.app/api/auth/callback/google` |
| `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET` | yes | | | GitHub, Settings, Developer settings, OAuth Apps. Callback URL: `https://popshorts.netlify.app/api/auth/callback/github` |
| `TRIGGER_SECRET_KEY` | yes | | yes | Trigger.dev, API keys, **Prod** secret key (`tr_prod_...`) |
| `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET` | yes (to make links) | yes | | Cloudflare R2; bucket `popshorts` |
| `OPENAI_API_KEY` | | yes | | platform.openai.com, API keys. Script, voice and pictures (phase 5). Needs prepaid credit |
| `ELEVENLABS_API_KEY` | | yes | | elevenlabs.io, Profile, API keys. Makes the voice and word timings; without it OpenAI speaks (that model shuts down 2027-01-06) |
| `ELEVENLABS_MODEL`, `ELEVENLABS_VOICE_ID` | | optional | | Default `eleven_multilingual_v2` and voice `21m00Tcm4TlvDq8ikWAM` |
| `OPENAI_SCRIPT_MODEL`, `OPENAI_VOICE_MODEL`, `OPENAI_VOICE_NAME`, `OPENAI_IMAGE_MODEL` | | optional | | Override the defaults `gpt-6-luna`, `gpt-4o-mini-tts` (shuts down 2027-01-06), `coral`, `gpt-image-2.6-flare` |
| `FREE_CREDITS`, `DAILY_SPEND_CAP_USD`, `VIDEOS_PER_HOUR`, `EDITS_PER_HOUR` | optional | | | Defaults 30 credits per account (15 s costs 5, 30 s 10, 60 s 20), $1 of estimated spend a day, 6 videos and 20 scene changes per account per hour |
| `REAL_PROVIDER_EMAILS` | yes | yes | | Comma-separated sign-in emails that get real providers (`*` for everyone). Addresses written out here need no credits on the site. Everyone else, and every run without both keys, gets placeholders |

Netlify's setting: Project configuration, Environment variables. Mark every secret as a secret and limit it to Production.

Optional on Netlify: `CONTACT_EMAIL`, the address shown on the privacy page for removal requests.

## Backup and restore

A Trigger.dev task saves the database to R2 every Sunday (`backups/slot-0.json` to `slot-7.json`, eight weeks). Sessions and sign-in tokens are left out. By hand:

```powershell
pnpm --filter @popshorts/db backup
```

```powershell
pnpm --filter @popshorts/db restore <file> --check
```

The second loads the file into a throwaway in-memory database to prove it restores. Without `--check` it loads into `RESTORE_DATABASE_URL`, which must be empty. The videos and pictures themselves stay in R2 and are not part of the backup.

## First-time database setup

Put `DATABASE_URL` in `.env.local`, then:

```powershell
pnpm --filter @popshorts/db migrate
```

Run it again after any new migration (`pnpm --filter @popshorts/db generate` creates them).

## Check what is missing

`/sign-in` lists the names of missing variables (never values).
