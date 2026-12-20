# RowApp – Plans (as of 2026-12-14)

**Status:** Plan 1 is done (PR #1). The codebase is English and the app supports 10 UI languages (PR #2, #4). Plan 10 was added (PR #3). All other plans are open.

| No. | Plan | Depends on | Size | Status |
|---|---|---|---|---|
| 1 | [Architecture: Next.js + Vercel + Neon](01-architecture.md) | – | large | **done** |
| 2 | [Accounts, profile, Strava](02-accounts-profile-strava.md) | 1 | medium | **done** except Apple, Strava |
| 3 | [Live heart rate, smartwatch, Apple Health](03-heart-rate-watch-health.md) | stage 1: none; stage 2: 1, 4 | small → large | stage 1 done (chest strap); stage 2 → Plan 11 |
| 4 | [Database and workout history](04-database-workout-history.md) | 1, 2 | medium | **done** except TCX |
| 5 | [Redesign the training view](05-ui-redesign.md) | (1 recommended) | large | **done** (new view is the default); TV screen later |
| 6 | [Live force curve](06-live-force-curve.md) | own firmware (RowApp Sensor) | medium | done |
| 7 | [Warm-up/cool-down as technique build-up](07-warmup-cooldown-drills.md) | (5 for the figure) | small–medium | done (on the Plan 10 engine) |
| 8 | [Tune the technique coach on real strokes](08-coach-technique-calibration.md) | 2–3 workouts with stroke data | medium | quick fixes done in the prototype; tuning open |
| 9 | [Coach boat as an opponent](09-coach-boat-opponent.md) | – | small–medium | done |
| 10 | [Technique drills during training](10-technique-drills.md) | i18n; engine shared with 7; uses 5, 8, 9 | large | 10.1–10.5 done, 10.6 open |
| 11 | [Companion app: iPhone + Apple Watch, Android](11-mobile-app.md) | 3 stage 1 | large | open |

## Decisions (2026-12-14)

- Next.js + Vercel (Hobby) + Neon Postgres + **Neon Auth** (not Clerk).
- The app is **public and non-commercial**; others may use it. The code lives in the public GitHub repo `rowapp`.
- Code and docs are in English; the app UI is multilingual (en, de, es, fr, it, pt, nl, pl, zh-Hans, ja), default = browser language.
- RowApp is meant for **any** supported rower, not only the WP1000 (device profile, see Plans 2 and 10).

## Suggested order

1. ~~Decide on **Plan 1** and build the skeleton (move the existing code without changing behavior).~~ Done.
2. In parallel, because they are independent: **6** (firmware + live force), **8** (data collection is already running), **3 stage 1** (chest strap).
3. Then **5** (UI) together with **7**, **9** and **10**, because they affect the same displays (7 and 10 share one drill engine).
4. **2 + 4** (accounts, Strava, history).
5. **11** (companion app: watch heart rate, Apple Health / Health Connect; replaces 3 stage 2) last.
