# PopShorts: implementation plan

2026-12-26. Builds [architecture.md](architecture.md) with the UI plan in `../popshorts-ui` (`DESIGN.md`, `packages/ui/tokens.css`, `mockups/c-story-panels`, `mockups/site`, `docs/connecting-to-popshorts.md`, `docs/anti-slop-rules.md`).

## How every phase runs

1. **Build** on a branch `phase-N-name`.
2. **Test:** type check, lint, unit tests and a production build in CI; the phase's own checks below; screens at 360 px and desktop against the anti-slop rules.
3. **Deploy:** check it on a Netlify deploy preview (no deploy credits), ask the owner, merge to `main` (one production deploy, 15 of 300 monthly credits), deploy Trigger.dev tasks if they changed, then check the live site.

A phase is finished only when its live check passes. Then stop and report before the next one.

**UI rule:** screens and components are written in `popshorts-ui/packages/ui` and copied into `popshorts` with `git subtree`. Never edit the copy. The package takes data and callbacks; it imports no database, provider or secret.

## Phases

| Phase | Build | Test | Deploy and check live | Owner does |
|---|---|---|---|---|
| 0. Foundations | pnpm workspace, Next.js 16 app, `packages/ui` with the tokens, font via `next/font`, `netlify.toml`, CI, secret scan of built files | CI green; tokens compile; default Tailwind colours do not exist | `popshorts.netlify.app` shows a styled holding page | Connect the repo to Netlify |
| 1. Render test | `packages/video` (9:16, captions three words at a time), one Trigger.dev task rendering fixed files to R2 | A deployed task renders a 60 s MP4; record time, memory, cost. **If it fails, stop and decide about Remotion Lambda** | The task in Trigger.dev production; MP4 plays from R2 | Create Trigger.dev and R2 accounts, add keys |
| 2. Screens with sample data | Create, making, failed, watch, library, first visit; view types and step statuses; Remotion Player in the player slot | Component tests per state; keyboard; axe; Playwright screenshots | All screens live on sample data, marked as samples | Review the look |
| 3. Sign-in and data | Neon, Drizzle schema, Better Auth (Google, GitHub), ownership checks | Signed-out and other-user requests are refused | Sign in on the live site; library is empty and private | Create Neon and the Google and GitHub OAuth apps |
| 4. Pipeline, fake providers | `core` state rules, `steps` table, tasks, fake adapters, progress polling, Retry | Full run yields an MP4; forced failures at each step show and retry; a finished step is not redone | A signed-in user makes a sample video end to end | Nothing |
| 5. Real providers | Script, voice, image, caption adapters; `models.yaml`; error classes; `doctor` task | Contract tests on recorded answers; a few real runs, cost noted; listen to scene-by-scene narration | A real video from a typed prompt, **for the owner's account only** | Provider keys; approve spend |
| 6. Credits and limits | Credit ledger (reserve, charge, refund), per-user rate limit, daily spend cap, MP4 download, delete | Two requests at once cannot overspend; a failed video is refunded; cap stops new runs | Public sign-up opens | Pick free credits and daily cap |
| 7. Launch | Marketing page from `mockups/site` with real videos and a pause button, privacy page, error pages, backup and restore | axe and Lighthouse; restore tried once; one other person makes a video | Full site at `popshorts.netlify.app` | Publish the Google sign-in; approve launch |
| 8. Scene changes | New words or a new picture for one scene of a finished video, 1 credit; a failed change leaves the video as it was | Only what depends on the change runs again; a failed change restores and refunds | Change a scene on the live site | Nothing |
| 9. Voices and languages | Pick who reads the story and its language | The choice reaches the script and voice services; captions render in each script | A live video in another language | Nothing |
| 10. Caption looks and music | A few caption styles; optional background music made by the project, so there are no rights to clear | Each look renders; music sits under the voice | A live video with both | Nothing |

Phases 8 to 10 come from the "extended" list in architecture.md, section 10 (2026-12-30).

## Before starting

- `popshorts-ui` has no commits yet, and `git subtree` needs them. It also has no GitHub repo; subtree works from the local folder.
- `pnpm` fails to start on this machine (reported by the UI session); fix it in phase 0.
- Using the subtree split is the UI plan's proposal. One repo would be simpler; say so before phase 0 if you prefer it.
- Secrets are never committed, printed or given a `NEXT_PUBLIC_` name. The old Insta Vid app, its database and keys are not used.
