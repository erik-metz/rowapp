# Plan 1 – Architecture

**Status:** Done (2026-12-14, merged in PR #1). Neon Auth chosen instead of Clerk; the app is public and non-commercial.

## Starting point

Before this plan, everything ran locally on the Mac:

- Brave connects to the ESP32 directly via **Web Bluetooth** and runs all of the training logic:
  plan, coach, force curve analysis, boat, pacing.
- `server.py` (Python) only serves the page and generates voice prompts (Piper offline, Microsoft voices online).
- Workout data lives in browser storage (localStorage) and is therefore tied to that one browser.

The **computation during a workout runs in the browser** and should stay there: Bluetooth only exists in the browser,
latency must stay below 50 ms, and a server would only add cost. The server only needs to handle:
sign-in, saving/loading workouts, Strava upload, and generating and caching voice prompts.

## Recommendation: Next.js on Vercel + Neon Postgres

| Building block | Choice | Why |
|---|---|---|
| Web app | **Next.js (App Router, TypeScript)** | same stack as Dorfdüsen; code, components and Strava know-how carry over |
| Hosting | **Vercel** | page is served statically/at the edge; functions only run briefly (sign-in, saving, Strava) → practically no CPU cost |
| Database | **Neon Postgres** + Prisma | like Dorfdüsen; a branch per feature/PR; the free tier lasts a long time |
| Sign-in | **Neon Auth** (managed Better Auth, built into Neon, user data branches with the database) with **Google** and **Apple**; Strava later as a linked account | decided 2026-12-14; not Clerk |
| Voice prompts | **Azure Speech** (the official service for the same Microsoft neural voices, 500,000 characters/month free) behind a route, results cached | `edge-tts` is unofficial access and can disappear at any time; fixed phrases are generated only once |
| Workout recording | **in the browser**, continuously saved to IndexedDB, uploaded at the end (and every minute as a checkpoint) | a workout is not lost if the Wi-Fi drops |
| Real time | no server connections of our own needed; for a "second screen/TV" later a realtime service (see Plan 5) | Vercel cannot hold long-lived WebSockets |

Against a **Python server on a VPS**: maintenance (updates, TLS, backups, monitoring) would be on us,
and Python adds nothing to the browser logic – the main logic is JavaScript anyway. Python stays only for
tools on the Mac (calibration script, pulse display).

## Key technical limit: Web Bluetooth

| Device | Web Bluetooth | Consequence |
|---|---|---|
| Mac/PC with Chrome, Edge, Brave (flag) | ✅ | main platform |
| Android phone/tablet with Chrome | ✅ | works without an app |
| iPhone/iPad (Safari, all iOS browsers) | ❌ | needs a native app or the Bluefy browser |
| TV (smart TV, Chromecast) | ❌ | TV only as a **display**, controlled from the Mac/tablet (Plan 5) |
| Firefox | ❌ | not supported |

## Target picture

```
ESP32 ──BLE──► Browser (Next.js client) ◄──BLE── Chest strap / watch bridge (Plan 3)
                    │  IndexedDB (local buffer)
                    │  HTTPS (JSON)
                    ▼
               Vercel (Next.js routes)  ──► Neon Postgres
                    │                  ──► Azure Speech (+ cache)
                    └──► Strava API (upload as rowing)
```

## Implementation steps

1. ~~New private repo `ruderspiel`~~ → done as the **public** GitHub repo `rowapp`: Next.js + TypeScript + Prisma + Neon;
   Vercel project (functions in `fra1`, close to Neon `eu-central-1`).
2. Split the existing `app.js` into modules without changing behavior:
   `ble/` (devices), `training/` (plan, zones, score), `coach/` (phrases, rules),
   `analysis/` (force curve), `audio/` (voice, metronome), `ui/` (canvas scenes).
   The game stays a client component; the home page becomes a normal React page.
3. Carry the tests over: the jsdom smoke test becomes Vitest tests for plan, zones, analysis and step test
   (golden tests against `prototype/app.js`).
4. Move voice prompts to `/api/tts` (Azure, cached in Postgres by a hash of voice + text + rate).
   The local Piper server stays optional for offline use.
5. Then sign-in (Plan 2) and database (Plan 4).

## Costs (order of magnitude)

Vercel Hobby €0 (non-commercial only; commercial use would need Pro at $20/month), Neon Free €0,
Azure Speech F0 €0 (500,000 characters/month, about 300 workouts), domain optional ~€10/year.

## Decisions (2026-12-14)

- Next.js + Vercel (Hobby/Free) + Neon Postgres + Neon Auth (not Clerk).
- Own app, permanently public; others may use it (non-commercial → Vercel Hobby is allowed).
- Public GitHub repo `rowapp`.
- Strava access for other users only later.
- Open: domain.

## 3D graphics later

- 3D is rendered by the **GPU in the browser**, not by the server → nothing changes for the load on Vercel.
- **Recommendation: Three.js via React Three Fiber** (or Babylon.js) instead of Unity:
  runs directly in the Next.js app, small download (~1 MB), shares state and Bluetooth data without a detour.
- Unity also works (WebGL export = static files, typically 20–100 MB), but needs a JS↔Unity bridge for the
  live data, loads slowly and is a second tool. Large Unity files would then belong in blob/CDN storage
  instead of the Vercel deployment.
- Preparation now: separate game logic from rendering (state as a plain data object per frame), so the
  2D canvas scene can later be replaced by a 3D scene.
