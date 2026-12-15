# Plan 9 – Coach boat as a real opponent

**Status:** Implemented (opponent model in `src/lib/training/opponent.ts`; the large gap display stays with plan 5).

Today the coach boat rigidly follows the plan (target watts). Request: it should **cheer you on and push you**, especially in sprints.

## Behavior per segment

| Segment | Coach boat |
|---|---|
| Warm-up / cool-down | rows alongside you (gap ≈ 0), no racing |
| Steady state | rows the target; if you fall > 15 m behind it slowly waits (rubber band), if you are far ahead it catches up → stays in sight |
| Sprint | **attack**: starts 1 s early, rows 5–10 % above your current sprint power (at least the sprint target); in the last 10 s it pushes once more → you have to fight to overtake it |
| Load (intervals) | rows exactly on target – a "pacemaker" |

- **Victory moments:** if you overtake the boat in a sprint → banner + announcement ("Overtaken! Keep him behind you!"), bonus points.
- **Attacks during steady state** (mode "hard"): every few minutes a 20 s surge by the coach boat; optionally go with it.
- **Opponent announcements** in the chosen style (drill: "I'm coming for you!").
- Difficulty: aggressiveness 0–3 in the settings.
- The ghost boat of your personal best stays unchanged (it replays your old run exactly).

## Implementation

1. Stop computing the coach boat's speed from the plan; use a separate model with a target gap per segment.
2. Make the controller logic testable (function `coachSpeed(state, you, segment)` with Vitest).
3. Announcements + banner + points; large gap display in the new UI (Plan 5).
