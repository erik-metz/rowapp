# Plan 5 – Redesign the training view ("readable from 3 m away")

**Status:** Steps 1–3 done. Approved 2026-12-15: the new view is the only training view (the classic view was removed). TV second screen later.
Open: approval of the new view with the simulation, then a small PR that makes it the default. The TV second screen is later.

Feedback from the first workout:
- Numbers at the bottom are easy to read, but the **labels are not**.
- Rower figure, moving dot and stroke rate next to it: good.
- Boat area top left: too small.
- Force curve area top right: too much small text, no time to read it.
- The words "legs/back/arms" change too fast to take in.

## Principles

1. **Nothing below 24 px** during a workout; labels at least 40 % of the number size.
2. **Graphics instead of text:** target/actual as bars, needles, colors. Text only for the single most important topic.
3. **One color = one meaning:** green on target, orange below/above, blue recovery, purple coach/ghost.
4. **Calm:** elements change at most once per stroke, except the pacing animation.
5. Layout for **16:9 landscape** (Mac and TV), with a separate variant for tablet portrait.

## New layout (draft)

```
┌───────────────────────────────────────────────────────────────┐
│ STEADY 2/4          ███████░░░░ 3:12 left            Sprint in 0:48 │  segment + progress
├───────────────────────────────┬───────────────────────────────┤
│  RACE (side view, large)       │  FORCE (live, large, simplified) │
│  You ◄── 12 m ──► Coach        │  target area + actual line       │
│  gap as a large number         │  legs | back | arms as           │
│                                │  3 colored fields, one lights up │
├──────────────┬───────────┬────┴──────┬────────────┬───────────┤
│ WATTS gauge   │ STROKE RATE│ PACER      │ HR (ring)   │ TIME/DIST.  │
│ target ▲ act. │ tgt ▲ act. │ + dot      │ zone 2      │             │
└──────────────┴───────────┴───────────┴────────────┴───────────┘
```

- **Watts and stroke rate as arc gauges** with a green target range and a needle (actual) – readable at a glance without reading a number.
- **Gap to the coach boat as a large number** ("+12 m" green / "−8 m" orange) instead of a small boat label.
- Race in **side view** with large boats; zoom stays automatic as today.
- **Technique cue**: one large icon (leg/back/arm) + at most 4 words ("catch earlier"); everything else only spoken.
- Pacer figure: the word only alternates between "DRIVE" / "recover"; body parts light up only in the figure, no changing text.
- Labels of the bottom tiles: 0.45 × number size, higher contrast.
- Adjustable **distance mode** (normal / TV): scales all fonts.

## TV as a second screen (later)

The Mac/tablet stays connected to the ESP32; a second page `/display/<code>` in the TV browser shows only the
training view. Data path: realtime channel (e.g. Ably/Pusher or a WebRTC data channel), 10 messages/s.

## Steps

1. Design draft as a clickable prototype with simulated data (get it approved before the rebuild).
2. Components: `Gauge` (target/actual), `RaceView`, `ForceLive`, `PacerFigure`, `HeartRing`, `SegmentBar`, `DrillCard`
   (technique drill: name, one sentence, strokes left – [Plan 10](10-technique-drills.md)).
3. Readability test: judge a screenshot at 1280×720 from 3 m away; record minimum sizes as a test.

## Implementation (beta)

The draft and the rebuild are one step: the new view is a complete, selectable layout, so it can be judged with the
simulation ("Simulate" on the start page) before it replaces the classic view.

- Setting: `settings.trainingView` (`classic` | `new`, unset = classic) and `settings.viewDistance` (`normal` | `tv`),
  picked on the start page (Options › Display, `components/setup/DisplayOptions.tsx`); the reading distance can also be switched
  during the workout from the controls at the bottom edge. The classic view (`components/TrainingScreen.tsx`) is unchanged.
- Components in `src/components/training/`: `NewTrainingScreen` (layout + frame loop), `SegmentBar`, `DrillCard`,
  `RaceView`, `ForceLive`, `Gauge` (watts and stroke rate), `PacerFigure`, `HeartRing`. Each renders once and registers
  a painter that `frameHooks.onFrame` calls; they draw on canvases or write DOM text only when it changed, so React does
  not re-render at 60 fps.
- Drawing in `src/lib/ui/`: `gauge.ts`, `race.ts` (side view, automatic zoom), `forceLive.ts`, `heartRing.ts`,
  `pacerFigure.ts` (reuses the figure from `pacer.ts`); pure helpers in `viewModel.ts`; sizes, scale and colors in
  `viewStyle.ts`.
- Principles as implemented:
  - **Sizes** (`viewStyle.ts`): a type table at 1280 × 720, nothing below 24 px, every label ≥ 0.45 × its number. The
    scale grows with the screen (1920 × 1080 → 1.5) but never shrinks below 1; the distance mode TV multiplies by 1.35.
    The values reach the CSS as `--fs-<role>` custom properties.
  - **One color = one meaning**: green on target, orange below/above, blue recovery, purple coach/ghost; everything
    else is neutral (own boat white, active body part white, heart-rate ring white).
  - **Calm**: numbers (watts, rate, gap, distance, heart rate, score) are latched per stroke (`StrokeLatch`), the force
    display is redrawn when a new curve arrives. Exceptions: the pacer animation, needles easing to the new value,
    and clocks (time, "Sprint in 0:48"), which tick once per second.
  - **Layout**: 16:9 landscape first; tablet portrait stacks race and force and puts the gauges in a 3-column grid.
  - **Focus view** (`FocusStage`, `focusView` in `viewModel.ts`): during warm-up, cool-down and technique drills only
    the rowing figure is shown. It zooms in from the small pacer over race, force and the bottom row and zooms back out
    when the main part starts (CSS transition on `#game-new.focus`); segment bar and drill card stay. With a reduced
    range of motion (arms only, arms and body) the moving body parts use the whole drive, so the arms pull on "drive";
    a new range waits for the next catch and blends in, so the figure never jumps. These phases earn no technique
    points and do not count in the workout's technique average.
  - Gauges use the same target ranges as `computeZone` (checked by a test); a drill without a power target shows a
    neutral watts gauge.
  - Technique cue: the legs/back/arms field with the fault turns orange and the fault's short text (≤ 4 words) appears
    next to the technique score; everything else is spoken.
- Readability test: `tests/trainingView.test.ts` checks the size table (minimum 24 px, label ratio, scale rules, CSS
  fallbacks equal to the table, no fixed font size below 24 px in the view's CSS) and the helpers.

Screenshots with simulated data (1280 × 720, during a drill, tablet portrait in German):

![New training view at 1280 × 720](img/05-training-view-1280x720.png)
![New training view during a technique drill](img/05-training-view-drill.png)
![New training view, tablet portrait](img/05-training-view-portrait.png)
