# PopShorts

Turns a prompt into a short, narrated, captioned video. Plans: `docs/implementation-plan.md`, `docs/architecture.md`.

## Develop

Needs Node 22+ and pnpm 10 (`corepack enable`).

```
pnpm install
pnpm dev          # http://localhost:3000
pnpm ci           # type check, lint, tests, build, secret scan
```

`packages/ui` is a copy from the `popshorts-ui` repo (git subtree). Never edit it here; change it there and run
`git subtree pull --prefix=packages/ui ../popshorts-ui ui-release --squash`.

Never commit secrets, and never name one `NEXT_PUBLIC_*`.
