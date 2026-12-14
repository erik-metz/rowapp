# Plan 5 – Redesign the training view ("readable from 3 m away")

**Status:** Open. Plan 1 (recommended prerequisite) is done.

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
