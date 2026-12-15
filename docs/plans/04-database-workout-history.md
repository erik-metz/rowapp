# Plan 4 – Database and workout history

**Status:** Done except TCX export – see [accounts.md](../accounts.md). Heart-rate series are stored when the browser sends them (plan 3).

## Data model (Neon Postgres, Prisma)

| Table | Contents |
|---|---|
| `Workout` | id, userId, start/end, type (time/distance/test), intensity, sustained power at the time, distance, duration, strokes, avg/max watts, avg stroke rate, kcal, avg/max heart rate, technique score, points, "on target", plan (JSON), segment statistics (JSON), stravaActivityId, source/device, technique setting and drills done (JSON: id, start, duration, result – [Plan 10](10-technique-drills.md)) |
| `WorkoutSeries` | 1 row per workout: time series **as compressed column fields** (time, distance, watts, stroke rate, heart rate – each at 1 Hz) instead of thousands of individual rows |
| `WorkoutStrokes` | 1 row per workout: per stroke time, watts, stroke rate, drive/recovery duration, technique score, findings and the force curve (24 points) – also as fields/arrays |
| `FitnessTest` | date, MAP, threshold, steps, max heart rate/threshold heart rate |
| `PersonalBest` | the best run per workout type and technique setting (for the ghost boat) |

Size: a 30-min workout ≈ 30–60 KB → 1,000 workouts ≈ 50 MB, well within the Neon free tier.

## Flow

- During the workout: the client continuously writes to IndexedDB; every minute a checkpoint to `/api/workouts/{id}`
  (if the browser crashes, at most one minute is lost).
- At the end: full upload; the server does nothing expensive, it only validates the summary and saves it.
- Home/history: list, weekly/monthly totals, curves per workout, fitness trend (step tests, watts-per-heartbeat trend),
  technique trend (which findings become rarer).
- Local workouts already stored today (incl. the new stroke data) are imported on the first sign-in.

## Steps

1. Schema + migrations, a Neon branch per feature.
2. API routes (create, checkpoint, finish, list, detail, delete) with Zod validation; users can only read their own data.
3. History page and workout detail (watts/heart rate/stroke rate over time, segments, best/worst force curve).
4. Ghost boat and personal bests from the database instead of localStorage.
5. Export (JSON, TCX) and deletion.
