# PopShorts: architecture

Updated 2026-12-26, checked against [features.md](features.md). Prices are US dollars, checked online on 2026-12-26, and exclude tax.

**Decided by you**

- **An entirely new project with the same features as Insta Vid:** a new name (**PopShorts**), new UI, new architecture, new repo, database and keys. No old code, design, data or users are carried over. "v1" below means Insta Vid and "v2" means PopShorts.
- **Next.js.** The brief started as "no Next.js"; you changed it: "Next JS actually would be much better in this case for us."
- **Netlify** hosts it, at a free `netlify.app` address.
- **Trigger.dev** runs the video pipeline and the render, which Netlify cannot.
- **Better Auth** for sign-in, which follows from having no domain of your own (Clerk's production mode needs one).
- **It is a pet project**, so the aim is to spend as little as possible.
- **Remotion** renders the MP4.
- **Audience:** people who want to generate AI stories, as with the first Insta Vid.
- **Extended features come later.** v2 first does what v1 promised, properly.

**Still proposed, not decided:** the database, file storage, models and the details. Open questions are in [section 10](#10-questions-only-you-can-answer).

## 1. Summary

A **Next.js 16** app on **Netlify** serves the pages and the API. Netlify's functions are too short for the video pipeline, so **Trigger.dev** runs it, including the Remotion render. **Neon** Postgres holds the data, **Cloudflare R2** the files, and **Better Auth** handles Google and GitHub sign-in. No server to manage, and nothing to pay for hosting until you pass the free limits; AI usage is billed from the start unless a provider's free tier covers it.

One part is unproven: rendering with Remotion inside a Trigger.dev task. It is the first thing to test. If it fails, Remotion Lambda is the fallback.

## 2. What to do better than v1

[features.md](features.md) has the full list. The ones that shape the design:

| Problem in v1 | Answer in v2 |
|---|---|
| **The database password is public and still accepted** (checked on the live site) | Only server code touches the database; section 8 |
| Paid API routes need no sign-in | Every route checks the session and ownership |
| The browser runs the pipeline; a refresh loses the video | A background task runs it from saved state |
| Credits are never taken, and are decided in the browser | A credit ledger on the server |
| Failures leave an endless spinner | A status and message for every step, with Retry |
| Export button does nothing | Remotion renders an MP4 |
| Scenes get equal time whatever is said; images are not 9:16 | Timing per scene, 1080×1920 |
| Retired script model, fixed in code | Models chosen in settings, checked regularly |

**Separate from this project:** the old site is still online, and starting a new project does not switch it off. It still publishes its database password and leaves its paid API routes open. To close that: reset the password in Neon (or delete the old database if you want nothing in it) and disable the old site in Netlify.

Next.js itself did not cause the leak. The `env` entry in `next.config.ts` did, by copying `DATABASE_URL` into the browser bundle.

## 3. Architecture

### 3.1 Netlify + Trigger.dev

```mermaid
flowchart LR
  B[Browser] -->|HTTPS| N[Netlify: Next.js pages and API]
  N --> P[(Neon Postgres)]
  N -->|start run| T[Trigger.dev: pipeline and render]
  T --> P
  T --> X[AI providers]
  T --> S[(R2 files)]
  B -->|signed links| S
```

| Part | Choice | Main alternative | Trade-off |
|---|---|---|---|
| Frontend | Next.js 16 App Router, Tailwind + shadcn with a new design, Remotion Player for preview | Vite single-page app | One project for pages and API |
| API | Next.js route handlers and server actions | Separate Hono or NestJS service | A separate API needs its own host and earns its place only if another client (mobile) appears |
| Background jobs | Trigger.dev tasks | Netlify background functions | Trigger.dev gives per-task retries, concurrency limits, run history and no maximum duration. It is a second account |
| Render | Remotion inside a Trigger.dev task | Remotion Lambda (AWS) | Section 6 |
| Database | Neon, Drizzle ORM (as v1), a separate branch for development and previews | Supabase | Neon sleeps when idle, which suits this. Use its WebSocket driver: v1's HTTP driver cannot run multi-statement transactions that read and then write |
| Files | R2 through the S3 API; a local folder in development | Netlify Blobs; Firebase Storage (v1) | R2 has no download fees. Video never passes through Netlify, whose functions cap a buffered response at 6 MB |
| Auth | Better Auth: Google and GitHub sign-in, users in Neon | Clerk (v1) | No outside account and no domain needed. There is no email-and-password or Facebook sign-in: verifying email addresses means running a mail service |
| Progress | The page asks for status every few seconds | Trigger.dev Realtime | Polling is simple and cheap; Trigger's free plan allows only 10 live connections |
| Hosting | Netlify Free, at `popshorts.netlify.app` | One small server | Section 3.3 |

### 3.2 Who does what

1. A server action checks the user, reserves credits, inserts the video and starts a run, keyed on the video ID so a double click starts one run.
2. A parent task runs script, then voice and image for every scene in parallel, then captions, then render. Each step is its own child task with its own retry settings.
3. Every task writes its result to the `steps` table. The database is the record; Trigger.dev only executes.
4. A scheduled task picks up videos left `queued` with no run, and refunds ones that died.

AI provider keys live only in Trigger.dev, so the web app cannot leak them.

### 3.3 Alternatives, set aside

| Option | For | Against |
|---|---|---|
| **Netlify only, plus Remotion Lambda**: background functions run the pipeline | No Trigger.dev account; the render route is documented by Remotion | An AWS account instead. Background functions stop at 15 minutes and Netlify retries a failed one twice, on its own timing; step retries, concurrency limits and run history are yours to build. Compute uses Netlify credits |
| One small server (Next.js + worker + pg-boss) | About €6 flat, a standard Remotion setup, contributors run it with Docker | A server to patch; set aside because you chose Netlify |
| Cloudflare Workflows + Containers | Durable steps, $5 a month | Leaves Netlify |

The pipeline rules live in a plain TypeScript package with no Next.js or Trigger.dev imports, so changing runner later changes the outer layer only.

## 4. The pipeline

### 4.1 Steps

```mermaid
flowchart LR
  S[script] --> V[voice, per scene]
  S --> I[image, per scene]
  V --> C[captions, per scene]
  C --> R[render MP4 and thumbnail]
  I --> R
```

The user picks a topic (preset or own text), a style and a length (15, 30 or 60 seconds), as in v1. The script step turns the length into a scene count and a word budget (about 2.5 words a second) and checks the answer against it.

Narration is made **per scene**, so each scene's length is known, pictures match the words and one scene can be redone alone. The cost is slightly less natural flow between scenes; test this early. A motion-clip step can be added between image and render later without changing the rest.

### 4.2 State

Tables: Better Auth's (`user`, `session`, `account`, `verification`), `videos`, `scenes`, `steps`, `assets`, `credit_ledger`, `settings`.

- `videos`: owner ID, title, topic, style, length, status, run ID, dates, settings snapshot.
- `steps`: kind, scene, status (`waiting`, `queued`, `running`, `succeeded`, `failed`, `canceled`), attempts, provider, model, error class and message, timings, estimated cost.

### 4.3 Retries

| Step | Attempts | First backoff (doubles) | Timeout | Special handling |
|---|---|---|---|---|
| script | 3 | 5 s | 60 s | Check against a schema; on a bad answer, retry with the error included |
| voice | 4 | 5 s | 90 s | Low concurrency to stay inside rate limits |
| image | 4 | 10 s | 3 min | Save the provider's job ID before waiting, so a retry checks the same job instead of paying twice |
| captions | 4 | 10 s | 3 min | Same with the transcript ID |
| render | 2 | 60 s | 20 min | Retry on a larger machine if it ran out of memory |

These are starting points to tune.

Every provider adapter turns its errors into one class:

| Class | Examples | What happens |
|---|---|---|
| `retryable` | 429, 5xx, network, timeout | Retry with backoff, honour `Retry-After` |
| `bad_output` | Invalid JSON, empty audio | Retry, at most twice |
| `rejected` | Safety filter | Stop the task without retrying; ask the user to change the text |
| `config` | Bad key, unknown or retired model (v1's failure today) | Stop without retrying, alert you |
| `budget` | No provider credit, daily spend cap hit | Pause the video and alert you |

Rules for every step:

- A finished step runs again only if its inputs change. Retry on a video skips what succeeded.
- Output is copied to R2 as soon as it arrives. **Replicate deletes API outputs after an hour.**
- A failed video keeps what was made.
- A task that crashes is retried; tasks are safe to run twice.

### 4.4 Errors the user and you see

- The user sees which step and scene failed, a plain message, and Retry or Edit. No credits are charged for a video that fails.
- You see class, provider, model, provider request ID and attempts in `steps`, with keys scrubbed. Trigger.dev's free plan keeps logs for **one day**, so anything you need later goes in the table.
- A small admin page lists failed steps.

## 5. Swapping models and providers

Each kind of work has one interface: `ScriptWriter`, `VoiceMaker`, `Captioner`, `ImageMaker`, `Renderer` (`MotionMaker` later). Adapters register by name. Defaults live in a file:

```yaml
# config/models.yaml (never any keys)
script:   { use: google/gemini-3.5-flash-lite, fallback: [anthropic/claude-haiku-5-5] }
voice:    { use: google/gemini-3.8-flash-lite-tts, voice: Kore }
captions: { use: assemblyai/universal-2 }
image:    { use: replicate/black-forest-labs/flux-schnell }
render:   { use: remotion/trigger }   # or remotion/lambda
```

- Precedence: the user's per-video choice (from an allowed list) → admin settings in the database → the file.
- API keys come only from environment variables in Trigger.dev. A provider without a key is hidden.
- Each video records the provider and model used.
- A scheduled `doctor` task makes one tiny call to each configured model weekly, so a retirement shows up before users hit it.
- A `fake` adapter for each interface runs the pipeline in tests with no keys and no cost.
- Fallback applies to `retryable` and `config` errors, never to get around a `rejected` one.

### 5.1 Model choices and prices

| Step | Proposed default | Price | Alternatives |
|---|---|---|---|
| Script | `gemini-3.5-flash-lite` (has a free tier, where Google uses your data to improve its products) | $0.30 in / $2.50 out per 1M tokens | `claude-haiku-5-5` $0.10 / $0.50 (no free tier); `gemini-3.8-flash` $0.75 / $3.75, **doubling on 2027-01-01** |
| Voice | `gemini-3.8-flash-lite-tts` | $12 per 1M audio tokens from 2027-01-01, about $0.018 a minute | `gemini-3.8-flash-tts` about $0.027 a minute; Google Chirp 3 HD (v1 uses Google Cloud TTS) $30 per 1M characters, 1M free a month; ElevenLabs $0.04 to $0.08 per 1,000 characters, with character timings |
| Captions | AssemblyAI `universal-2` (v1 uses AssemblyAI) | $0.15 per audio hour, $50 free credit | `assemblyai-stt-3-7` $0.21; use ElevenLabs timings and skip the step |
| Images | Replicate `flux-schnell` | $0.003 per image | fal.ai same model, $0.003 per megapixel; `gemini-3.1-flash-lite-image` $0.034 (no free tier) |
| Motion (later) | | | fal.ai PixVerse V6 $0.005/s or Grok Imagine 1.5 $0.01/s (resolution not stated); `gemini-omni-1.2-flash` about $0.07/s at 720p |

Do not build on: the Veo models in the Gemini API (shut down 2026-10-22), `gemini-3.1-flash-lite` (2027-05-07), `gemini-2.5-flash-image` (2027-03-15), Gemini 3.1 and 2.5 preview TTS (2027-01-30).

Replicate limits accounts with granted credit and no payment method to 6 requests a minute, so image concurrency is a setting.

## 6. Render

Remotion: the MP4 comes from the same React composition as the in-browser preview, written fresh for 9:16 and per-scene timing. Netlify only shows the preview; it does not render.

| | Inside a Trigger.dev task (chosen) | Remotion Lambda (fallback) |
|---|---|---|
| Documented | **No.** Neither Remotion nor Trigger.dev describes it | Yes |
| Extra account | None | AWS, with an IAM user |
| Cost per 60 s video | About $0.03 if it takes 3 minutes on 2 vCPU / 4 GB (assumed) | About $0.02 (Remotion's example), plus storage |
| Limits | Machines up to 8 vCPU / 16 GB | 15 minutes per function, far more than needed |

What makes the first one uncertain: Remotion needs a Linux with glibc 2.35 or newer and several system libraries. Trigger.dev can install system packages, but the page I read does not say which OS version its image uses. It should work; milestone 1 finds out.

**Licence:** free for individuals and companies of up to 3 people. Larger ones pay; automated rendering is $0.01 per render with a $100 monthly minimum. That also applies to a larger company self-hosting your open-source app, so say so in the README.

## 7. Running costs

### 7.1 AI cost per video (60 seconds, 8 scenes)

| Item | Low-cost defaults | Higher quality |
|---|---|---|
| Script | $0.004 | $0.014 (`gemini-3.8-flash`, 2027 price) |
| Voice | $0.018 | $0.072 (ElevenLabs v4, about 900 characters) |
| Captions | $0.003 | $0.003 |
| 8 images | $0.024 | $0.27 (Gemini lite image) |
| **Total** | **about $0.05** | **about $0.36** |

Token and character counts are my estimates; retries add to them.

### 7.2 Platforms per month

| Service | Free | When you pass it |
|---|---|---|
| Netlify | 300 credits, **hard limit**: every site in the account is paused until more are available. A production deploy costs 15, bandwidth 20 per GB; previews are free | $9 for 1,000 credits, $20 for 3,000 |
| Trigger.dev | $5 of compute, about 150 videos with the render inside; tasks **stop** when it is used up | $10 plan with $10 included, then usage |
| Neon | 100 compute-hours and 1 GB per project | $0.106 per compute-hour, $0.35 per GB |
| R2 | 10 GB, no download fees | $0.0185 per GB-month for new subscriptions from 2027-01-01 |
| Better Auth, Google and GitHub sign-in | Runs inside your app; no domain to buy | |

| Videos a month | Platforms | AI, low-cost | AI, higher quality |
|---|---|---|---|
| 20 | $0 | $1 | $7 |
| 100 | $0 | $5 | $36 |
| 1,000 | About $35 to $45 | $50 | $360 |

For a pet project, expect to pay only for AI, and use the low-cost models. The platform figures are estimates from the assumed 3-minute render. Twenty production deploys alone use all of Netlify's free credits, so deploy deliberately. At an assumed 30 MB per video with scene files, R2's free space holds about 300 videos; delete intermediate files after a set time. I could not check whether Netlify's service agreement restricts commercial use on the free plan.

## 8. Security

- **No `env` entry in `next.config`.** No secret is ever named `NEXT_PUBLIC_…`; both are copied into the browser bundle.
- Database and storage modules import `server-only`, so importing one from a client component fails the build.
- CI searches the built browser files for key and connection-string patterns.
- Every route handler and server action checks the session and ownership itself; server actions are public endpoints. Route protection in `proxy.ts` (formerly `middleware.ts`) is an extra, not the check.
- Secrets sit in Netlify's and Trigger.dev's environment settings. Deploy previews get development values, never the production database. Social sign-in on preview addresses needs extra setup.
- Google sign-in asks only for name, email and profile, so it needs no Google review and works for any Google account once published.
- Environment is validated at startup. Only `.env.example`, with empty values, is committed. New keys and a new database; nothing from v1.
- Public sign-up spends your money: free starting credits as in v1, charged on the server, plus per-user rate limits and a daily spend cap.
- Files are private, served by short-lived signed links.
- Topics are user input: pass them to the model as data, validate the answer, keep provider safety filters on.

## 9. Repo layout and milestones

### 9.1 Layout (pnpm workspaces)

```
popshorts/
  apps/
    web/          Next.js: pages, route handlers, server actions
    tasks/        Trigger.dev tasks and trigger.config.ts
  packages/
    core/         pipeline rules, types, schemas (no I/O)
    providers/    script/ voice/ captions/ image/ render/, each with a fake
    db/           Drizzle schema and migrations
    storage/      R2 and local folder
    video/        Remotion composition, used by preview and render
  config/models.yaml
  netlify.toml
  docs/
  .env.example
```

Contributors need their own Trigger.dev and Neon free accounts and a Google or GitHub OAuth app to run the whole site; tests run without them.

### 9.2 Milestones, in order

| # | Milestone | Done when |
|---|---|---|
| 0 | Set up: repo, new Neon database, new provider keys, Trigger.dev account | An empty project deploys to Netlify |
| 1 | Render test on Trigger.dev | A **deployed** task renders a 60 s 9:16 MP4 from fixed files and saves it to R2; machine, time and cost noted. If it fails, decide again, with Remotion Lambda as the fallback |
| 2 | Walking skeleton with fake providers | A Netlify page starts a run that goes through every step and yields an MP4; retry and failure tests pass |
| 3 | Real providers | The same with real models; error classes and `doctor` work |
| 4 | UI design, then web app | New look agreed for the main screens; sign in, create (presets, style cards, length), progress, retry, preview, library with title, date, status and delete, mobile menu |
| 5 | Credits and export | MP4 download; credits charged and refunded correctly; spend cap on |
| 6 | Launch | Live at `popshorts.netlify.app`; Google sign-in published; CI with secret scan; a database restore tried once; a landing page that describes what exists |
| Later | Extended features | You choose |

## 10. Questions only you can answer

None of these blocks milestones 0 and 1.

1. Are Google and GitHub sign-in enough? v1 also offered Facebook and email.
2. How many free videos should a new user get, and what is the most you would spend in a month? (v1: 30 credits, at 10 a video.)
3. A separate AI video tool called [PopShort.AI](https://apps.apple.com/app/id6473722262) already exists. Fine for a pet project; think again before promoting this one.
4. Is 9:16 the only format at first? English only?
5. Which licence? The repo is private for now. `features.md` describes the old site's security holes, so do not make it public while that site is online.
6. Which provider accounts do you have or want to pay for (Gemini, Replicate, AssemblyAI)?
7. "GTA" is another company's trademark: what should that style be called?

**For later: what "extended" adds.** Candidates: edit the script and redo single scenes; more voices and languages; music and caption styles; AI motion clips; publishing to YouTube Shorts, TikTok or Instagram; more lengths and shapes; series or templates; self-hosters' own API keys. Payments are left out unless you want to sell it.

## Sources

Read 2026-12-26. Google's `ai.google.dev` pages redirect to `aistudio.google.com`; parts of its pricing page (the lite text, TTS, image and video prices) were read through a summary, so confirm those before budgeting.

- Netlify: [pricing](https://www.netlify.com/pricing/), [credit plans](https://docs.netlify.com/manage/billing/billing-for-credit-based-plans/credit-based-pricing-plans/), [function limits](https://docs.netlify.com/build/functions/configuration/), [background functions](https://docs.netlify.com/build/functions/background-functions/), [Next.js support](https://docs.netlify.com/build/frameworks/framework-setup-guides/nextjs/overview/)
- Trigger.dev: [pricing](https://trigger.dev/pricing), [machines](https://trigger.dev/docs/machines), [limits](https://trigger.dev/docs/limits), [system packages](https://trigger.dev/docs/config/extensions/aptGet)
- Remotion: [server rendering options](https://www.remotion.dev/docs/compare-ssr), [Linux requirements](https://www.remotion.dev/docs/miscellaneous/linux-dependencies), [Lambda](https://www.remotion.dev/docs/lambda), [Lambda cost](https://www.remotion.dev/docs/lambda/cost-example), [licence](https://www.remotion.dev/docs/license/pricing)
- Next.js: [releases](https://nextjs.org/blog), [environment variables](https://nextjs.org/docs/app/guides/environment-variables)
- Google: [pricing](https://aistudio.google.com/docs/pricing), [deprecations](https://aistudio.google.com/docs/deprecations), [speech](https://aistudio.google.com/docs/speech-generation), [Cloud TTS pricing](https://cloud.google.com/text-to-speech/pricing)
- Other models: [Anthropic pricing](https://platform.claude.com/docs/en/about-claude/pricing), [Replicate pricing](https://replicate.com/pricing), [retention](https://replicate.com/docs/topics/predictions/data-retention), [rate limits](https://replicate.com/docs/topics/predictions/rate-limits), [fal.ai](https://fal.ai/pricing), [ElevenLabs](https://elevenlabs.io/pricing/api), [AssemblyAI](https://www.assemblyai.com/pricing)
- Sign-in: [Better Auth with Google](https://www.better-auth.com/docs/authentication/google), [with GitHub](https://www.better-auth.com/docs/authentication/github), [Google app verification](https://support.google.com/cloud/answer/13463073), [Google app audience](https://support.google.com/cloud/answer/15549945), [Netlify disable project](https://docs.netlify.com/manage/projects/disable-project/)
- Data and other: [Neon](https://neon.com/pricing), [R2](https://developers.cloudflare.com/r2/pricing/), [Clerk](https://clerk.com/pricing), [Clerk production](https://clerk.com/docs/guides/development/deployment/production), [Hetzner](https://www.hetzner.com/cloud/cost-optimized/), [Cloudflare Containers](https://developers.cloudflare.com/containers/pricing/)
