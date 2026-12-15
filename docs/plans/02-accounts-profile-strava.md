# Plan 2 – Accounts, profile, Strava

**Status:** Sign-in (Google, email/password), profile wizard, settings sync and "My data" are done – see [accounts.md](../accounts.md). Open: Sign in with Apple and production Google keys (need credentials), Strava.

## Sign-in

- **Neon Auth** (managed Better Auth) with Google and "Sign in with Apple" (an Apple developer account exists:
  create a Services ID + sign-in key, register the callback URL of the Vercel domain).
- Sessions in Neon; there are no passwords.
- The game stays usable without signing in (locally); after signing in, local workouts are uploaded once.

## Profile (first-time setup after sign-in, everything optional except the name)

| Field | Used for |
|---|---|
| Display name | leaderboards/other people's ghost boats (later) |
| Birth year, weight, height | kcal, W/kg, max heart rate estimate (208 − 0.7 × age) |
| Resting heart rate, max heart rate (if known) | heart rate zones |
| Sustained power, last step test | training plans (today `settings.ref`) |
| Coach style, voice, rate, metronome | today in `settings` |
| Device | ESP32 name + calibration values (inertia, drag, radius) – for comparing several devices later |
| Device profile | rower type (water/air/magnetic/other), adjustable straps, sends force curves – filters technique drills ([Plan 10](10-technique-drills.md)) |
| Rowing experience | new / some / experienced / competitive – sets technique defaults (frequency, level, jargon), see [Plan 10](10-technique-drills.md) |

## Strava

- A dedicated Strava API application (don't share the one from Dorfdüsen, otherwise permissions and limits get mixed).
- OAuth with scope `activity:write` (+ `read`); tokens encrypted in Neon, renewed via the refresh token.
- After the workout (button or automatic): the server creates a **TCX file** with a time series
  (distance, watts, stroke rate as "cadence", heart rate if available) and uploads it via `POST /uploads`;
  then `sport_type = Rowing`, title e.g. "RowApp · 30 min moderate · 4.1 km",
  description with technique score and sprint results.
- Important: new Strava apps can at first **only be used by their owner** (1 athlete).
  For more users you have to apply to Strava for an extension. That is enough for personal use.
- Avoid duplicate activities: if someone also wears a watch that uploads to Strava,
  that results in two activities. Solution in Plan 3 (the watch only feeds heart rate into the game; only we record).

## Steps

1. Prisma schema: `User`, `Account`, `Session` (managed by Neon Auth), `Profile`.
2. Sign-in page + profile wizard (4 steps: name → body data → rowing experience and device → offer a step test).
3. Move settings from localStorage into the profile (one-time migration).
4. Connect/disconnect Strava in the settings; upload route + TCX generator with tests.
5. Privacy: a "My data" page with export (JSON) and account deletion.
