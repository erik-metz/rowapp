# RowApp – Plans (as of 2026-12-14)

**Status:** Plan 1 is done (merged in PR #1). All other plans are open.

| No. | Plan | Depends on | Size | Status |
|---|---|---|---|---|
| 1 | [Architecture: Next.js + Vercel + Neon](01-architecture.md) | – | large | **done** |
| 2 | [Accounts, profile, Strava](02-accounts-profile-strava.md) | 1 | medium | open |
| 3 | [Live heart rate, smartwatch, Apple Health](03-heart-rate-watch-health.md) | stage 1: none; stage 2: 1, 4 | small → large | open |
| 4 | [Database and workout history](04-database-workout-history.md) | 1, 2 | medium | open |
| 5 | [Redesign the training view](05-ui-redesign.md) | (1 recommended) | large | open |
| 6 | [Live force curve](06-live-force-curve.md) | firmware patch | medium | open |
| 7 | [Warm-up/cool-down as technique build-up](07-warmup-cooldown-drills.md) | (5 for the figure) | small–medium | open |
| 8 | [Tune the technique coach on real strokes](08-coach-technique-calibration.md) | 2–3 workouts with stroke data | medium | quick fixes done in the prototype; tuning open |
| 9 | [Coach boat as an opponent](09-coach-boat-opponent.md) | – | small–medium | open |

## Decisions (2026-12-14)

- Next.js + Vercel (Hobby) + Neon Postgres + **Neon Auth** (not Clerk).
- The app is **public and non-commercial**; others may use it. The code lives in the public GitHub repo `rowapp`.

## Suggested order

1. ~~Decide on **Plan 1** and build the skeleton (move the existing code without changing behavior).~~ Done.
2. In parallel, because they are independent: **6** (firmware + live force), **8** (data collection is already running), **3 stage 1** (chest strap).
3. Then **5** (UI) together with **7** and **9**, because they affect the same displays.
4. **2 + 4** (accounts, Strava, history).
5. **3 stage 2** (watch app) last.
