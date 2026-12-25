# Insta Vid: what the current app does

Checked 2026-12-26 against `insta-vid-nextjs` (branch `main`, commit `a7f37f1`) and https://insta-vid.netlify.app. File paths below are inside that old repo. The keep / change / drop notes are suggestions for you to decide.

## Read this first

These three problems are in the site that is live now, whatever happens to v2.

1. **The leaked database password still works.** `next.config.ts` sends `DATABASE_URL` to the browser. Loading `/dashboard` while signed out, the site's own database requests returned 200. So the password had not been reset when I looked. Anyone can read or change every user and video row.
2. **The four paid API routes need no sign-in.** `middleware.ts` turns Clerk on but protects nothing. Signed-out test requests reached all four handlers.
3. **Signed-out visitors can open the dashboard and the create form.**

Suggested now: reset the password in Neon, and take the old site offline or disable its API keys. Resetting alone is not enough if the site is rebuilt, because the new password would be published the same way. Keep the new repo private until this is done, since this file describes the holes.

## How to read the evidence tags

| Tag | Meaning |
|---|---|
| **[Live]** | I saw it on the live site, signed out |
| **[Test]** | I ran the old dashboard layout and create page locally, with fake sign-in and API responses and a throwaway in-memory Postgres |
| **[Code]** | Read in the code only |
| **[Earlier]** | Reported by an earlier check of the live site; not rechecked |
| **[Docs]** | From the provider's public pages; the service was not called |

I did not sign in, create a video or spend any credits. I did not confirm which commit Netlify built; what I could see matches `main`.

## Summary

| Feature | State | Evidence |
|---|---|---|
| Landing page | Works, but promises things that don't exist | Live |
| Sign-up and sign-in | Forms load; sign-in worked. Clerk is in development mode | Live, Earlier |
| Dashboard and video library | Loaded when signed in; endless spinner when signed out | Earlier, Live |
| Create form | Works, except the topic picker keeps a stale value | Live |
| Video generation | **Broken** at the first step (retired model) | Earlier, Docs |
| Saving and charging credits | **Broken**, even if the model is fixed | Test |
| Player opening after creation | **Broken**, even if the above are fixed | Test |
| Playback from the dashboard | Unchecked | Code |
| Export / download | **Never built** (button does nothing) | Code |
| Upgrade and Account pages | **Never built** (404) | Live |
| Payments | None | Code |

**Fixing the Gemini model name would not make video creation work.** After it, the video would be saved, no credits taken, the spinner would never clear and the player would never open.

## 1. Screens and flows

### 1.1 Landing page (`/`)

- **What it does:** hero, genre cards, visual theme cards, sign-up buttons, footer.
- **Code:** `src/app/page.tsx`, images in `public/`.
- **Services and data:** none.
- **State:** renders [Live].
  - "Watch Demo" has no click handler [Live].
  - Genre and theme cards look clickable but aren't [Code].
  - It advertises Romance, Adventure and Sci-Fi genres and a "Custom" style; the form offers none of these [Code].
  - "Join thousands of creators", "30-60s" (the form also offers 15) and "© 2025" [Code].
  - The browser tab says "Create Next App", on every page [Live].
- **Suggestion:** *change.* Rewrite it around what v2 really does, with a real demo video.

### 1.2 Sign-up, sign-in, sign-out

- **What it does:** Clerk's hosted forms. Sign-in offers Google, Facebook or email; sign-up offers Google, Facebook or email and password [Live]. Sign-out and profile sit behind Clerk's avatar button in the header [Code].
- **Code:** `src/app/(auth)/sign-in/…/page.tsx`, `…/sign-up/…/page.tsx`, `src/app/layout.tsx`, `middleware.ts`.
- **Services:** Clerk.
- **Data:** accounts live in Clerk. On any page load while signed in, `src/app/provider.tsx` looks up the email in `users` and inserts a row (name, email, picture) if there is none. The row gets 30 credits by default.
- **State:**
  - Forms load [Live]; sign-in worked [Earlier].
  - "Development mode" badge: the live site uses a Clerk development instance, which is not meant for production [Live].
  - The sign-up page is unstyled and sits in the top-left corner [Live].
  - `name` is required in the database, so a Clerk account without a full name would get no row and no credits [Code].
  - On first sign-in the header can read the row before it exists and show no credits until a reload [Code].
- **Suggestion:** *keep* social and email sign-in. *Change:* create the user row on the server, make name optional. Which auth service is in `architecture.md`.

### 1.3 App frame: header, side menu, credits badge

- **What it does:** logo, credit count (red under 10), avatar menu, "Dashboard" button, side menu with Dashboard, Create New, Upgrade, Account.
- **Code:** `src/app/dashboard/layout.tsx`, `_components/Header.tsx`, `_components/SideNav.tsx`.
- **Data:** reads the signed-in user's `users` row, straight from the browser.
- **State:**
  - The header's "Dashboard" button does nothing [Live].
  - Upgrade and Account lead to 404 [Live].
  - On a phone-width screen the side menu disappears and nothing replaces it [Live].
  - The name shows as "Insta Vids" here and "Insta Vid" on the landing page [Live].
- **Suggestion:** *keep* the simple layout, *add* a mobile menu, *drop* dead links until the pages exist.

### 1.4 Dashboard / video library (`/dashboard`)

- **What it does:** shows your videos as a grid of thumbnails; click one to play it. With none, shows "You do not have any videos" and a Create button.
- **Code:** `src/app/dashboard/page.tsx`, `_components/VideoList.tsx`, `_components/EmptyState.tsx`.
- **Services:** Neon (queried from the browser), Firebase Storage (images and audio), Remotion (thumbnails are drawn in the browser, not stored).
- **Data:** reads `videoData` rows where `createdBy` is your email.
- **State:**
  - Loaded when signed in [Earlier]. Whether existing thumbnails and files still load is **not checked**.
  - Signed out, the spinner never ends [Live].
  - No titles, dates, sorting, paging, rename or delete; a database error is not shown [Code].
- **Suggestion:** *keep.* *Change:* add title, date, status (generating / failed / ready), delete and retry, with stored thumbnails.

### 1.5 Create form (`/dashboard/create-new`)

- **What it does:** three choices, then "Create Short Video" (labelled 10 credits).

| Field | Options |
|---|---|
| Content | Custom Prompt (free text), Random AI Stories, Thriller, Comedy, Fun Facts, Bed Time Story |
| Style | Realistic, Cartoon, WaterColor, Comic, GTA (picture cards) |
| Duration | 15, 30 or 60 seconds |

- **Code:** `create-new/page.tsx`, `_components/SelectTopic.tsx`, `SelectStyle.tsx`, `SelectDuration.tsx`.
- **State:**
  - The form renders and the content list opens [Live].
  - **Stale topic** (`SelectTopic.tsx:22`): after picking "Custom Prompt" and then "Comedy", the list shows Comedy but the form still holds "Custom Prompt" [Live]. If you had typed text, it keeps the text [Code].
  - Choosing Custom Prompt and typing nothing leaves the words "Custom Prompt" as the topic [Live].
  - Nothing is validated: an empty form sends "undefined" as topic, style and length [Code].
  - Duration is only words in the prompt; nothing enforces it [Code].
- **Suggestion:** *keep* the presets, the picture-card style picker and free text. *Change:* validate, and add language and voice. "GTA" is another company's trademark; consider a neutral name.

### 1.6 Video generation

One button starts this chain, run step by step **by the browser** (`create-new/page.tsx`):

```mermaid
flowchart LR
  A[Script] --> B[Narration] --> C[Captions] --> D[Images, one at a time] --> E[Save row] --> F[Take 10 credits] --> G[Open player]
```

While it runs, a blocking "Generating your video… Don't refresh" box is shown (`CustomLoading.tsx`). There is no progress, cancel, retry or resume.

| Step | What it does | Code | Service and model | Reads / writes | State |
|---|---|---|---|---|---|
| Script | Prompt to a JSON list of scenes (image prompt and narration text) | `api/get-video-script`, `configs/AiModel.ts` | Gemini `gemini-1.5-flash` | Nothing stored | **Broken:** returns 404 [Earlier]; Google has shut the 1.5 models down [Docs] |
| Narration | Joins all scene text into one MP3 | `api/generate-audio` | Google Cloud Text-to-Speech, `en-US`, female, default voice | Writes `insta-vid/audio/<id>.mp3` to Firebase | Unchecked |
| Captions | Word-by-word timings from the MP3 | `api/generate-caption` | AssemblyAI, no model named | Reads the MP3 link | Unchecked. A default model should still apply [Docs] |
| Images | One 1024×1280 picture per scene | `api/generate-image` | Replicate, SDXL-Lightning 4-step, pinned version `5599ed30…` | Writes `insta-vid/images/<time>.png` to Firebase | Unchecked. The version is still listed [Docs] |
| Save | Stores script, audio link, captions, image links | `page.tsx:150` | Neon, from the browser | Inserts into `videoData` | Works [Test]; see duplicates below |
| Charge | Subtracts 10 credits | `page.tsx:38` | Neon, from the browser | Updates `users.credits` | **Broken** [Test] |
| Open player | Shows the result | `PlayerDialog.tsx:30` | | Reads the new row | **Broken** [Test] |

**Why charging fails.** `page.tsx:31` asks the wrong React context for the user's details, so they are always `undefined`. The new balance becomes "not a number", Postgres rejects it, and the rest of the function never runs. Spinner stays, no message [Test].

**Why the player doesn't open.** The dialog only looks for a video when a flag changes. The flag starts as `true` and is set to `true` again, so it never changes [Test, with the charging bug patched in the test copy].

**Other faults**

- When the script step fails, the spinner stays forever with no error [Test]. This is what you see today. Failures in the narration and caption steps end the same way [Code].
- After a failed charge, leaving the create page and coming back **saves the same video again** [Test]. Starting a second video in that session would also save mixes of old and new parts [Code].
- A failed image is silently left out as an empty entry [Code].
- The image step waits on Replicate with no time limit, and ignores a "canceled" result [Code].
- Refreshing or closing the tab loses the video after money has been spent [Code].
- One Gemini chat is shared by every request on the same server, so one person's prompts stay in the next person's context [Code].
- The prompt asks for a `ContentText` field but the code reads `contentText` [Code].

**Suggestion:** *keep* the recipe (script → voice → captions → images). *Change:* run it on the server as a job with saved progress, retries and visible errors; charge on the server; check the script's shape; make the models settings, not code. Details are in `architecture.md`.

### 1.7 Playback

- **What it does:** a dialog titled "Your Video is ready" with a player: images in turn with a zoom, the narration, and one caption word at a time.
- **Code:** `_components/PlayerDialog.tsx`, `_components/RemotionVideo.tsx`.
- **Services:** Remotion Player in the browser. No video file exists; the video is assembled each time you play it.
- **Data:** reads one `videoData` row and its Firebase files.
- **State:** **not checked** (needs sign-in). From the code:
  - Opening from a dashboard card should work.
  - Only "Cancel" closes it; the ✕, Esc and clicking outside do nothing. Cancel always goes to the dashboard.
  - The zoom is timed over the whole video instead of per scene, so it is slower and weaker than intended.
  - Scenes get equal time, whatever is being said.
  - Shapes don't match: images 4:5, player 2:3, thumbnails 3:4. None is the 9:16 of Shorts, Reels or TikTok.
- **Suggestion:** *keep* Remotion and this composition as a starting point. *Change:* 9:16, timing per scene, nicer captions.

### 1.8 Export / download

- **State:** **unfinished.** The "Export" button has no action [Code]. `remotion/Root.tsx` holds a placeholder (landscape, 2 seconds, named "Empty") and `@remotion/cli` is installed, so rendering was started but never connected.
- **Suggestion:** *build it.* Without an MP4 you cannot post the video anywhere.

### 1.9 Credits and billing

- **What it does:** 30 free credits per new user, 10 per video, shown in the header.
- **Code:** `db/schema.ts`, `Header.tsx`, `create-new/page.tsx:38-63`.
- **State:**
  - Credits are never taken (1.6) [Test].
  - A user with 0 credits still gets the whole generation [Test]. With the charging bug patched, the balance goes to -10 [Test]; the code shows a warning message but carries on [Code].
  - Everything is decided in the browser, so anyone can give themselves credits [Code].
  - No way to buy more. No payment service anywhere. A `subscription` column exists and is never used [Code].
  - "Upgrade" is a 404 [Live].
- **Suggestion:** *keep* a usage limit, since each video costs you money. *Change:* enforce it on the server with a record of each charge and refund. *Drop* paid plans unless you want to sell this.

### 1.10 Missing and error pages

- `/upgrade`, `/account`: linked from the menu, **never built** [Live].
- 404 page (`src/app/not-found.tsx`): works [Live].
- There are no error pages, admin screens, settings, sharing links or publishing features [Code].

## 2. Data

Two tables (`src/db/schema.ts`):

| Table | Columns |
|---|---|
| `users` | `id`, `name`, `email` (unique), `createdAt`, `subscription`, `imageUrl`, `credits` (default 30) |
| `videoData` | `id`, `script` (JSON), `audioFileUrl`, `captions` (JSON), `imageList` (text list), `createdBy` (email) |

- Videos belong to users by email only. Topic, style, length, date and status are not saved.
- The migrations don't match the schema: they never create `videoData` or `credits` [Code]. A fresh database cannot be built from them.
- Files are in Firebase Storage under `insta-vid/audio/` and `insta-vid/images/`. The server uploads without signing in, so the storage rules probably let anyone write too; I did not test that [Code].
- **Suggestion:** *change.* Give videos an owner ID, title, settings, date and status; store scenes separately. *Drop* the old migrations.

## 3. Outside services

| Service | Used for | Setting name | State |
|---|---|---|---|
| Clerk | Sign-in | Clerk's publishable and secret keys | Up, development instance [Live] |
| Neon Postgres | Data | `DATABASE_URL` | Up; **password public and still accepted** [Live] |
| Google Gemini | Script | `GEMINI_API_KEY` | Model retired |
| Google Cloud TTS | Narration | `GOOGLE_API_KEY` | Unchecked |
| AssemblyAI | Captions | `ASSEMBLYAI_API_KEY` | Unchecked |
| Replicate | Images | `REPLICATE_API_TOKEN` | Unchecked (account and balance too) |
| Firebase Storage | Audio and images | `FIREBASE_API_KEY` | Unchecked. Firebase now requires its pay-as-you-go plan for Storage [Docs] |
| Netlify | Hosting | | Serving [Live] |

One video means one script call, one narration, one transcription and one image per scene.

## 4. Security problems to leave behind

| Problem | Where | Evidence |
|---|---|---|
| Database password in the public JavaScript; all data access from the browser | `next.config.ts`, every page that imports `@/db/drizzle` | Code, Live |
| API routes need no sign-in and have no rate limit: anyone can spend your API money | `middleware.ts`, `src/app/api/*` | Live |
| The script route passes any text to Gemini; the caption route transcribes any audio link | `api/get-video-script`, `api/generate-caption` | Code |
| The caller chooses the audio file name, so files can be overwritten | `api/generate-audio` | Code |
| Some error details are returned to the caller | `api/*` | Live |

## 5. Keep, change, drop: for you to decide

| Item | Suggestion |
|---|---|
| Core idea: topic + style + length → narrated, captioned short | **Keep** |
| Topic presets and free text, picture-card style picker | **Keep** |
| Script → voice → captions → one image per scene | **Keep** the order, swap models freely |
| Remotion composition and in-browser preview | **Keep**, rework for 9:16 and per-scene timing |
| Free starting credits and a cost per video | **Keep** the limit, rebuild on the server |
| Generation driven by the browser | **Change** to a server job with progress and retry |
| Browser talking to the database | **Drop** |
| MP4 export | **Add** (promised by a button, never built) |
| Titles, delete, retry, video status | **Add** |
| Mobile menu, error messages | **Add** |
| Account page | **Add later**, or rely on the sign-in service's menu |
| Upgrade page, `subscription` column, payments | **Drop** for now |
| Old migrations, placeholder Remotion root, unused packages (`replicate`, `@netlify/plugin-nextjs`, default SVGs) | **Drop** |
| Old users and videos | Your call. Only worth moving if the files still load |

Choices about what "extended" should add are in `architecture.md`, section 10.

## 6. Not checked yet

- Anything that needs sign-in: the dashboard with real videos, playback, the avatar menu, and whether old Firebase files still load. Signing in on the site would settle these at no cost.
- Narration, captions, images and storage with real keys. This needs a real generation, which spends money, and the script step blocks it anyway.
- Provider accounts, balances and Netlify settings.
