# Plan 8 – Tune the technique coach on real strokes

**Status:** Quick fixes done in the prototype (2026-12-14) and carried over in Plan 1; stroke data is being collected; tuning is open.

## Findings from the first workout (2026-12-14)

- 30 min moderate, 654 strokes, avg 37 W, on target 75 %, **technique average 46/100**.
- "More pressure from the legs" came up very often (finding `startSlow`) – at the same time power was 40 W instead of 33 W,
  which triggered "slow down". Contradiction: the technique cue sounded like **more force**, but meant **catch earlier**.
- The curve analysis thresholds were only tuned with simulated curves. On a water rower, force builds up
  more slowly for physical reasons (the water has to be accelerated first, the strap has some slack); in addition, the force is
  computed from the paddle shaft and lags slightly. The target curve (peak at 40 %) is probably too strict.

## Done immediately (2026-12-14)

- "Pressure" cues (hesitant start, late peak, arms too early, early drop-off) are **no longer announced during
  warm-up/cool-down**, nor when power is already on target or above.
- Wording changed: "Not harder, just earlier. Push with the legs right at the catch."
- "Too much power" during steady state only from +25 % (previously +12 %).
- **Every stroke is now saved with its force curve (24 points), drive/recovery duration and findings**
  (last 10 workouts in the browser) – the basis for tuning.

## Tuning

1. After 2–3 workouts, analyze the saved curves: distribution of peak position, rise at 12 %, dips.
2. **Personal target curve**: derive it from the best 20 % of your own strokes (highest technique score at stable power);
   use the ideal shape only as a starting value. Set thresholds relative to your own spread.
3. Cues only when a finding occurs in ≥ 4 of 6 strokes **and** differs from your own normal state.
4. Cues always with **what + how**, never just "more": timing (earlier/later), sequence (legs→back→arms), calm (recovery).
5. Power and technique cues must never contradict each other: if power is too high, no force-related
   technique cues.
6. Sprint targets: in the first workout 75–99 W were rowed instead of 47 W → derive the sprint target from the step test
   (zones 5–6) instead of a fixed 1.35 × sustained power.

## Steps

1. Analysis script for exported workouts (Python, kept outside the repo) + report.
2. Rework `analyzeCurve` to use the personal reference; tests with the real curves.
3. Sprint/load targets from the step test zones.
