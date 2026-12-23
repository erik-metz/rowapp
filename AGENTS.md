<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## Project: RowApp

Rowing training game for a smart water rower (Christopeit WP1000 + ESP32-S3 running ESP Rowing Monitor 7.2.0).
The repo is public and the app is non-commercial.

### Architecture

- Next.js (App Router, TypeScript) on Vercel, functions in `fra1`; Neon Postgres (`eu-central-1`) via Prisma; Neon Auth (Google/Apple).
- All training logic runs in the browser (Web Bluetooth to the ESP32, < 50 ms latency). The server only does
  sign-in, storage and voice prompts (`/api/tts`: Azure Speech, cached in Postgres).
- Plans and decisions: [docs/plans/00-overview.md](docs/plans/00-overview.md). Accounts, sync and history API: [docs/accounts.md](docs/accounts.md). Power calibration, target watts, heart-rate zones: [docs/training-load.md](docs/training-load.md).

### Folders

| Path | Contents |
|---|---|
| `src/app/` | Pages and API routes |
| `src/lib/` | Browser game logic: `ble/`, `training/`, `coach/`, `analysis/`, `audio/`, `ui/`; account sync in `account/`; the test mode in `selfTest.ts`; server code in `server/` |
| `src/components/` | React UI |
| `prisma/` | Schema and migrations |
| `tests/` | Vitest, including golden tests against `prototype/app.js` |
| `docs/plans/` | Implementation plans |
| `firmware/` | Rower/board profiles, calibration script, pulse test |
| `mobile/` | Companion app (Expo): phone as Bluetooth heart-rate strap, later Apple Watch and Apple Health ([Plan 11](docs/plans/11-mobile-app.md)); own `package.json`, see `mobile/AGENTS.md` |
| `hardware/` | 3D-printable parts (magnet ring for the Hall sensor); the browser generator is `src/lib/hardware/` |
| `prototype/` | Frozen German reference prototype |

### Commands

```sh
npm test            # Vitest (unit + golden tests)
npm run typecheck   # tsc --noEmit
npm run lint        # ESLint
npm run build       # production build
```

### Conventions

- Code, comments, docs, commit messages and PRs are written in English.
- UI strings go through i18n (locales: en, de, es, fr, it, pt, nl, pl, zh-Hans, ja); never hard-code user-facing text.
- Never commit secrets. Only `.env.example` is tracked; real values live in `.env.local` and in Vercel.
- Always run the Neon CLI with `--profile rowapp`.
- `prototype/` is the frozen German reference used by the golden tests. Do not change `prototype/app.js`,
  `prototype/index.html` or `prototype/server.py`.
- Do not add firmware binaries: the original ESP Rowing Monitor has no license for redistribution.
