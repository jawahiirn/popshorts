# Phase 1: render test result

2026-12-26. Task `render-test` in `apps/tasks`, deployed to Trigger.dev production (version 20261226.2), Remotion 4.0.551 inside the task.

**Result: it works.** A deployed task rendered a 60 s, 1080×1920, 30 fps H.264 MP4 and saved it to the private R2 bucket `popshorts`. The file was fetched through a one-hour signed link, probed with ffprobe (h264, 1080×1920, 30 fps, 60.0 s) and a frame checked: captions three words at a time with the spoken word on yellow, Bricolage Grotesque loaded.

| Measure | Value |
|---|---|
| Machine | `medium-2x`: 2 vCPU, 4054 MB, Linux 6.18 |
| Browser ready (Chrome Headless Shell download) | 3.0 s warm run; about 16 s on the first run, when it was downloaded cold |
| Remotion bundle | 11.3 s |
| Render, 1800 frames | 117.0 s (about 15 frames a second) |
| Upload to R2 | 1.8 s |
| Total | 133 s; the run page shows 2 min 14 s including start-up |
| Peak memory of the Node process | 1528 MB (Chrome's own memory is not counted; the container has no cgroup peak file to read) |
| MP4 size | 1.7 MB |
| Cost | Not read from the dashboard. At Trigger.dev's published medium-2x rate, 134 s should be about $0.02, so the free $5 covers roughly 250 such renders. Check Usage in the dashboard. |

## Caveats

- **The fixture is easy.** Ten flat vector scenes, no audio, no photographic images. Real scenes with 1080×1920 pictures and audio mixing will render slower and use more memory. Measure again in phase 5.
- Chrome is downloaded in every cold container. It was 3 s on the second run, 16 s on the first.
- Captions use Bricolage Grotesque at weight 800, loaded from Google Fonts at render time. The narrow width axis (`font-stretch`) used on the web is not applied; check this when the caption look is signed off.
- `@remotion/google-fonts` has to be listed in `additionalPackages`, because only the Remotion bundler imports it.

## How it runs

```powershell
pnpm --filter @popshorts/tasks deploy   # copies packages/video/src, then trigger deploy
```

Then Test → `render-test` → Run in the Trigger.dev dashboard, or trigger it with the SDK. Needs `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY` and `R2_BUCKET` set in the Trigger.dev environment.

## Phase 5: first real video (2026-12-28)

15 s bedtime story, watercolour, made from the live site. 74 s from pressing Make to a finished 1080x1920 H.264 + AAC MP4 (3.0 MB, 14.5 s): script 5.5 s (`gpt-6-luna`), each picture 6-7 s (`gpt-image-2.6-flare`, low), each voice under 2 s (ElevenLabs `eleven_multilingual_v2`), render 52 s. Every step passed first time. Found and fixed: captions ran off the edge, the main character changed between pictures, narration was quiet (-28 dB mean).
