# Plan 7 – Warm-up and cool-down as technique build-up

**Status:** Implemented (2026-12-15) on the Plan 10 drill engine: option “technique warm-up” (short/normal), stages counted in strokes, reverse stages at the end of the cool-down, pacer figure with a range-of-motion parameter. The plan keeps its time-based segments; the build-up runs as a drill slot over the warm-up. Open: stage check via stroke length, stretching tips.

Request: build up the warm-up slowly instead of "more pressure" – the classic build-up drill:

| Stage | Movement | Strokes |
|---|---|---|
| 1 | arms only (legs straight, upper body slightly back) | 10 |
| 2 | arms + upper body | 10 |
| 3 | quarter slide | 10 |
| 4 | half slide | 10 |
| 5 | full slide, easy | rest of the warm-up |

Cool-down: in reverse (full slide easy → half → upper body + arms → arms only), followed by stretching tips.

## Implementation

- **Count strokes, not seconds:** the stroke counter comes from the ESP32; each stage ends after 10 strokes.
- **The pacer figure shows the current movement** (arms only, with upper body, quarter/half/full slide) – the animation
  from Plan 5 gets a range-of-motion parameter for this.
- **Announcement per stage** ("Stage 2: add the upper body. Ten strokes."), in between only counting the last 3 strokes.
- **No watt targets** during warm-up/cool-down, only stroke rate (18–20) and a guide value.
- **Check that the stage is right:** stroke length is estimated from energy per stroke (today `strokeLen`):
  arms only ≈ 30–40 % of the full length, full slide 100 %. If it deviates a lot, a friendly hint
  ("arms only, legs stay straight"). Calibrate thresholds with real strokes.
- Force curve during warm-up: judge the shape only (even, no dip), **never "more pressure"**.

## Steps

0. Build on the drill engine and catalog from [Plan 10](10-technique-drills.md): the build-up is a drill sequence
   (`pick-drill` / `reverse-pick`), not a separate mechanism.
1. New segment type `drill` with `stage` and `strokes` instead of a duration in the plan.
2. Segment change by stroke count; the timeline shows the stages.
3. Figure range of motion per stage; phrases for friendly/drill style.
4. Configurable: "technique warm-up" on/off, length (short 3 stages / normal 5 stages).
