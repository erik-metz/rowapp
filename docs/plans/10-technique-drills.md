# Plan 10 – Technique drills during training

Status: **10.1–10.5 implemented** (2026-12-15); 10.6 (programmes) open. Code: `src/lib/technique/` (catalog, slot planner, selector, engine, checks, settings, texts), texts in the `technique` section of every locale, library page `/technique`.

**Update 2026-12-25:** drills are shorter again (one minute, 90 s at most) and wait for steady rowing after the warm-up
and after hard segments, see [training load, section 4](../training-load.md). Lengths below are history.

**Update 2026-12-22 (after a 10 km workout where drills came as one sentence and were over before they made sense):**
every drill in the main part is announced and explained **a minute before it starts** (`PREVIEW_SEC`, event
`preview`): how it is done (two or three sentences, `i18n/drillGuide/<locale>.ts`), what to watch (the reminder) and
what it is for, spoken and on the drill card with a countdown. That minute is kept free of sprints, intervals and other
drills (5 s after a hard segment for "sprint done"); a segment change in it only shows its banner. "By need" picks the
drill when it is announced, never after. Drills are longer: timed drills 90 s, stroke drills mostly 20 strokes, slots
90 s and allowed across adjacent steady segments. The library shows the guide too.
- 10.1: checkbox, random selection, slots, voice and banner, muted hints, separate best-run key (with Plan 7).
- 10.2: 53 drills (52 pickable) in all 7 categories with `requires`, cues for both coach styles in all 10 languages, per-drill targets incl. rate ladders (`spmLadder`), stroke-counted drills, pacer range of motion; the coach boat rows alongside during every drill.
- 10.3: selection mode `By need` (`technique.select`): issue rates of the last 50 strokes outside drills (re-picked when a slot starts) merged with the last 3 saved runs; `ISSUE_DRILLS` maps the analysis keys to drills; score = need × freshness × variety × random.
- 10.4: `Choose myself` with a picker by category on the start page (rotation by freshness), technique library page linked from the start page.
- 10.5: checks in `technique/check.ts` (pause, ratio, rate, power, consistency, rising, curve – curve only with force curves), one feedback sentence per measured drill, 25 points per drill + 25 when the check is met, result-screen section “Technique drills”, drills stored as `HistoryRun.drills` (`{ id, start, duration, strokes, check, value, result, points }`) and synced to `Workout.drills`. Thresholds are first guesses, to be tuned with real strokes (Plan 8).
Originally added 2026-12-14, open questions decided the same day. Depends on the i18n work (all drill texts in every UI language).
Shares its engine with [Plan 7](07-warmup-cooldown-drills.md) (technique warm-up/cooldown), uses [Plan 8](08-coach-technique-calibration.md) thresholds, [Plan 5](05-ui-redesign.md) for display, [Plan 9](09-coach-boat-opponent.md) for the
coach boat's behaviour during a drill.

## Idea

A new training option **“Include technique”** (checkbox in the training settings). When it is on, short technique
drills are woven into the workout: the coach explains the drill in **one spoken sentence**, the rower does it for
30–90 seconds (or 10–20 strokes), then goes back to normal rowing. Drills come from a **large catalog** (target 50+),
and a different one is chosen each time – **randomly with variety**, **by need** (what the force-curve analysis and the
history say needs work), or **chosen by the rower**.

This is what rowing coaches call *drills* or *focus strokes*: a few minutes where you deliberately row differently
(legs only, pause after the hands, half slide …) or concentrate on one aspect (sequence, relaxed shoulders, ratio).

## Principles

1. **One thing at a time.** One drill, one sentence, one focus. No other technique hints while a drill runs.
2. **Never at the wrong moment.** Not in sprints, intervals, the fitness test, or the 20 s before a sprint.
   Best slot: the calm base phase **after a sprint**, once breathing has settled (≈ 30–45 s after the sprint ends).
3. **Targets follow the drill.** A legs-only or pause drill lowers power and rate on purpose – the app must not nag
   “more pressure” then, and the coach boat (Plan 9) adapts.
4. **Variety.** Never the same drill twice in a row; least-recently-used drills first; rotate categories.
5. **Measurable where possible.** Many drills can be checked with the sensors we have (power, rate, drive/recovery
   time, force curve, stroke length estimate). Drills that cannot be measured (grip, breathing, gaze) are “feel” drills:
   no score, only the cue.
6. **Safe by default.** Advanced drills (feet out, eyes closed, power 10) are opt-in.
7. **Works on every rower.** RowApp is not WP1000-only: drills declare what they need from the machine
   (`requires`), and the device profile says what the machine has. Drills that don't fit are never offered.
8. **Name and meaning.** The coach always says both: the drill's name (rowing jargon, e.g. “pick drill”) and the
   one-sentence description. The library page shows both too.

## Drill catalog (first version)

`Format` = typical length. `Signal` = what the app can measure to give feedback (– = feel only).
Spoken cue = the one-sentence explanation (friendly coach; the drill instructor gets its own variant; every text in
all UI languages).

### A. Sequence and body parts (pick-drill family)

| id | Drill | Spoken cue (example) | Format | Signal |
|---|---|---|---|---|
| `arms-only` | Arms only | “Legs straight, body leaning slightly back – row with the arms only.” | 10 strokes | very short stroke length, low energy per stroke |
| `arms-body` | Arms and body | “Legs stay straight; swing the body forward from the hips, then arms.” | 10 strokes | stroke length ≈ 50–60 % |
| `quarter-slide` | Quarter slide | “Add a little leg: come only a quarter of the way up the slide.” | 10 strokes | stroke length ≈ 70 % |
| `half-slide` | Half slide | “Half slide – legs, body, arms in that order, short and crisp.” | 10 strokes | stroke length ≈ 80 % |
| `pick-drill` | Pick drill (build-up) | “We build the stroke up: arms, then body, then quarter, half and full slide.” | 5 × 5 strokes | stroke length steps up |
| `reverse-pick` | Reverse pick | “Full slide down to arms only, step by step, keeping the rhythm.” | 5 × 5 strokes | stroke length steps down |
| `legs-only` | Legs only | “Arms long, body forward – drive with the legs only.” | 10–15 strokes | early peak, short stroke, low power |
| `legs-body` | Legs and body, arms long | “Arms stay straight; legs drive, then the body opens.” | 10 strokes | peak position, no arm tail |
| `say-sequence` | Say the sequence | “Think it on every stroke: legs – body – arms, arms – body – legs.” | 1 min | – |
| `recovery-sequence` | Recovery order | “On the way back: hands first, then body, only then bend the knees.” | 1 min | recovery longer than drive |

### B. Catch

| id | Drill | Spoken cue (example) | Format | Signal |
|---|---|---|---|---|
| `catch-pause` | Pause at the catch | “Pause one second at the front, then drive off quickly.” | 10 strokes | long recovery, steep force rise |
| `quick-catch` | Quick catch | “Same force, just earlier – pressure from the very first centimetre.” | 20 strokes | force at 12 % of the drive (issue `startSlow`) |
| `shins-vertical` | Shins vertical | “At the front, shins vertical, heels may lift, chest on the thighs.” | 1 min | stroke length ≈ 100 % |
| `hang` | Hang on the handle | “Arms long like ropes – hang your body weight on the handle, don't pull with the arms.” | 1 min | peak not late (issue `armsEarly`) |
| `push-the-floor` | Push the footboard away | “Think of pushing the footboard away, not pulling the handle.” | 1 min | early peak |

### C. Drive

| id | Drill | Spoken cue (example) | Format | Signal |
|---|---|---|---|---|
| `legs-first-10` | First 10 cm with the legs | “The first ten centimetres belong to the legs alone.” | 1 min | peak position |
| `hold-body-angle` | Hold the body angle | “Keep the body forward until the legs are half down, then open.” | 1 min | no early peak followed by a drop (issue `earlyDrop`) |
| `connected-drive` | Seat and handle together | “Seat and handle move together – don't let the seat shoot away.” | 1 min | smooth rise, no dip (issue `dip`) |
| `smooth-pressure` | Smooth pressure | “Build the pressure like squeezing a sponge, no jerks.” | 1 min | roughness (issue `jagged`) |
| `pressure-ladder` | Pressure ladder | “Same rate: half pressure, three-quarter, then full – ten strokes each.” | 3 × 10 strokes | power steps at constant rate |
| `power-10` | Power 10 (advanced) | “Ten power strokes – everything into the legs, then relax.” | 10 strokes | power ≥ 130 % target |
| `heels` | Push through the heels | “Push through the whole foot, heels down early.” | 1 min | – |
| `flat-handle` | Level handle path | “Handle travels in a straight line, same height out and back.” | 1 min | – |

### D. Finish

| id | Drill | Spoken cue (example) | Format | Signal |
|---|---|---|---|---|
| `finish-pause` | Pause at the finish | “Hold one second at the finish: tall, handle at the lower ribs.” | 10 strokes | longer cycle, clean curve end |
| `draw-through` | Draw it through | “Pull the handle all the way to your body before you let go.” | 1 min | curve end (issue `abruptEnd`) |
| `elbows-past` | Elbows past the body | “Elbows past the body, close to the ribs, shoulders down.” | 1 min | – |
| `tall-finish` | Tall finish | “Lean back only slightly – like eleven o'clock, core firm.” | 1 min | – |

### E. Recovery, ratio and rhythm

| id | Drill | Spoken cue (example) | Format | Signal |
|---|---|---|---|---|
| `hands-away-pause` | Pause hands away | “Pause briefly after the hands go out, then body, then slide.” | 10 strokes | recovery ≥ 2 × drive |
| `body-over-pause` | Pause body over | “Pause with the body already forward, knees still straight.” | 10 strokes | recovery ≥ 2 × drive |
| `triple-pause` | Triple pause | “Three short stops: hands away, body over, half slide.” | 8 strokes | long recovery |
| `ratio-1-2` | Ratio one to two | “Count with me: one on the drive, two-three on the way back.” | 1–2 min | drive : recovery ≈ 1 : 2 (issue `rushed`) |
| `slow-slide` | Slow slide | “Let the boat run under you – roll forward slowly, drive fast.” | 1 min | recovery longer, rate −2 |
| `rate-steps` | Rate steps, same power | “Keep the watts, change only the rate: 20, then 22, then 24.” | 3 × 30 s | power constant while rate changes |
| `low-rate-power` | Low rate, full length | “Rate 18, long strokes, full power on every stroke.” | 1 min | power at low rate |
| `metronome-lock` | Lock onto the beat | “Catch exactly on the beat, every stroke.” | 1 min | stroke timing vs metronome beat |
| `consistency` | Same stroke every time | “Ten identical strokes – same watts, same rhythm.” | 10 strokes | power spread < ±5 % |

### F. Posture and relaxation

| id | Drill | Spoken cue (example) | Format | Signal |
|---|---|---|---|---|
| `loose-grip` | Loose grip | “Hold the handle with hooked fingers, thumbs relaxed.” | 1 min | – |
| `low-shoulders` | Shoulders down | “Shoulders away from the ears, neck long.” | 1 min | – |
| `breathing` | Breathing rhythm | “Breathe out on the drive, in on the way forward.” | 1 min | – |
| `neutral-back` | Neutral back | “Pivot from the hips, back long – no rounding at the front.” | 1 min | – |
| `head-up` | Head up, eyes level | “Eyes on the horizon, head still.” | 1 min | – |
| `relax-recovery` | Relax on the recovery | “Work on the drive, rest on the way forward – let everything go loose.” | 1 min | – |

### G. Feel and awareness

| id | Drill | Spoken cue (example) | Format | Signal |
|---|---|---|---|---|
| `listen-water` | Listen to the water | “Listen to the tank: one even swoosh per stroke, no gurgling at the start.” | 1 min | curve smoothness (water rowers only) |
| `quiet-slide` | Quiet slide | “Make the recovery silent – no bang at the front.” | 1 min | – |
| `count-strokes` | Count it down | “Count the last five strokes of each ten out loud in your head.” | 1 min | – |
| `eyes-closed` | Eyes closed (opt-in) | “Close your eyes for ten strokes and feel the rhythm.” | 10 strokes | consistency |
| `feet-out` | Feet out of the straps (opt-in) | “Loosen the straps: if you stay on the seat at the finish, your timing is right.” | 1 min | – (only rowers with adjustable straps) |
| `race-start` | Race start (advanced) | “Start sequence: three-quarter, half, three-quarter, full, then ten high.” | 15 strokes | rate and power profile |

The table is the seed; the catalog lives in code and grows over time (target 50+ incl. variants, e.g. pause
lengths, slide fractions, rate ladders up/down).

## Machine compatibility

RowApp should work with any rower that speaks the supported Bluetooth protocols, not only the WP1000. So:

- **Device profile** (part of the profile in Plan 2, editable in the settings): rower type `water | air | magnetic |
  other`, `adjustableStraps` (yes/no), `forceCurve` (does the machine send force curves?), name.
  Defaults are detected where possible (ESP Rowing Monitor sends force curves; FTMS-only rowers don't).
- Each drill has `requires?: ('waterTank' | 'adjustableStraps' | 'forceCurve')[]`. Examples: `listen-water` needs a
  water tank; `feet-out` needs adjustable straps; drills whose feedback depends on the curve fall back to
  “feel only” without `forceCurve`.
- Texts stay machine-neutral (“the handle”, “the tank” only in water-rower drills). Remaining WP1000-specific UI text
  (e.g. the start-page subtitle) becomes generic in the same step.

## Experience profile (onboarding)

After the first login (Plan 2's profile wizard gets one extra step) – and always editable in the settings – the rower
describes their experience:

| Experience | Defaults it sets |
|---|---|
| New to rowing | technique on, frequency **many**, basic drills only, longer explanations, build-up warm-up (Plan 7) |
| Some experience (fitness rower) | technique on, frequency **normal**, basic drills |
| Experienced / club rower | technique optional, frequency **few**, advanced drills unlocked |
| Competitive | technique off by default, advanced drills, jargon-first cues |

Without an account (local use) the same question appears once on the start page. The profile only sets defaults;
every value can be changed per workout.

## Settings (training setup)

- ☐ **Include technique** (off by default at first).
- When on:
  - **Selection:** `Random` (variety) · `By need` (default once Plan 8 data exists) · `Choose myself`
    (multi-select by category or single drills, with the one-sentence explanation shown next to each).
  - **How often:** few · normal · many – default from the experience profile (see below for what it means).
    Easy workouts get more slots automatically, hard ones fewer.
  - **Level:** basic / advanced (unlocks `power-10`, `race-start`, `eyes-closed`, `feet-out`).
- Stored with the other settings (now localStorage, later the profile in Plan 2).

## Where drills go in the workout

The plan builder marks **technique slots**; the drill engine fills them at runtime (so “by need” can react to the
current session).

| Segment | Drill allowed? | Notes |
|---|---|---|
| Warm-up | yes – build-up drills (Plan 7) | `pick-drill`, `arms-only`, `arms-body`, `slow-slide`, posture drills |
| Base (Dauerzug) | **main slot** | start ≥ 30 s after a sprint ends, end ≥ 20 s before the next sprint |
| Sprint / work / test step | no | |
| Rest (in hard workouts) | short feel drills only | `breathing`, `low-shoulders`, `relax-recovery` |
| Cooldown | relaxation and ratio drills | `reverse-pick`, `ratio-1-2`, `relax-recovery` |

- Number of drills = f(duration, frequency setting, intensity); never two in one segment if it is shorter than 3 min.
- **Frequency (decided):**
  - *many*: a drill after **every** sprint, plus one in every base phase longer than 4 min.
  - *normal*: a drill after **every second** sprint (the 1st, 3rd, …), plus one in base phases longer than 6 min;
    at least one drill per workout of 15 min or more.
  - *few*: one drill in the first half and one in the second half of the main part.
  - Workouts without sprints (e.g. short easy rows): slots every 4 / 6 / 10 min.
- Distance workouts: slots are placed by coach distance, like sprints today.
- The timeline shows technique slots as small markers; the plan text lists how many drills are planned.

## During a drill

1. **Intro** (banner + voice): drill name (jargon) + the one-sentence description. Example:
   “Technique: hands-away pause. Pause briefly after the hands go out, then body, then slide.”
   For “new to rowing” the description comes first and the name after it (“… – that's called the pick drill.”).
   Jargon names are localized where the sport has its own term and kept in English where rowers use the English one.
2. **Targets switch** to the drill's overrides (e.g. `legs-only`: no power target, rate 18–20; `rate-steps`:
   rate target changes every 30 s, power target unchanged). The zone display shows “Technique” instead of “in target”.
3. **Coaching:** normal power/rate/technique hints are muted; only the drill's own reminder (1–2 per drill, e.g. at
   halfway) and stroke counting (“three, two, one”) are spoken.
4. **Pacer figure** (Plan 5/7) shows the drill's motion range and pauses (arms only, half slide, pause positions).
5. **Coach boat** (Plan 9) rows the drill pace alongside, no racing.
6. **End:** “And back to normal rowing.” + one feedback sentence if the drill is measurable
   (“Good – recovery was twice as long as the drive.” / “Still a bit rushed – we'll practise that again.”).
7. **Points:** completing a drill gives a small bonus; meeting a measurable criterion gives more. The drill time does
   not count against “in target %”.
8. **Ghost boat and best times (decided):** workouts are compared only with workouts that have the same technique
   setting. The best-run key gets a suffix (`time|30|mod|tech`), so drills never make a personal best look worse
   and the ghost boat never races a drill-free run. Existing keys stay valid for workouts without technique.

## Selection algorithm

Score every eligible drill and pick the best (with a little randomness):

```
score = need × freshness × variety × fit × random(0.8–1.2)
need       = 1 + weight of matching issues (analysis of the last ~50 strokes + last 3 sessions)   [By need]
             1                                                                                 [Random]
freshness  = grows with time since the drill was last done (least-recently-used first; 0 if done this session)
variety    = 0.3 if the previous drill was in the same category, else 1
fit        = phase allowed? level allowed? measurable signal available (e.g. force curve present)? else 0
```

- **Choose myself:** only the selected drills, rotated in order of freshness.
- Issue → drill mapping uses the existing analysis keys:
  `startSlow` → `quick-catch`, `catch-pause`; `latePeak`/`armsEarly` → `legs-only`, `hang`, `legs-first-10`;
  `earlyDrop` → `hold-body-angle`, `legs-body`; `dip` → `connected-drive`; `abruptEnd` → `draw-through`, `finish-pause`;
  `jagged` → `smooth-pressure`, `listen-water`; `rushed` → `ratio-1-2`, `hands-away-pause`, `slow-slide`.
- A drill history (id, date, result) is stored per session (localStorage now, `Workout.drills` JSON in Plan 4) to
  compute freshness and to show progress (“`rushed` appears 40 % less since you started ratio drills”).

## Data model (code)

```ts
interface Drill {
  id: string;
  category: 'sequence' | 'catch' | 'drive' | 'finish' | 'recovery' | 'posture' | 'feel';
  level: 'basic' | 'advanced';
  phases: SegKind[];                     // where it may run
  format: { strokes: number } | { seconds: number } | { steps: DrillStep[] };
  targets?: { powerFactor?: number | null; spm?: number; spmDelta?: number; ratio?: number };
  motion?: { range: number; pauses?: ('catch' | 'finish' | 'hands' | 'body' | 'halfSlide')[] }; // pacer figure
  issues: IssueKey[];                    // which analysis findings it helps with
  check?: DrillCheckId;                  // how to measure success, if at all
  optIn?: boolean;                       // feet-out, eyes-closed …
}
// Texts per locale: name, cue (one sentence), reminders[], feedbackGood, feedbackRetry, explanation (library page),
// each for the friendly coach and the drill instructor.
```

- Catalog: `src/lib/technique/catalog.ts`; texts in the locale files; engine: `src/lib/technique/engine.ts`
  (slot planning, selection, targets, checks) – pure functions, tested with Vitest like the rest of `training/`.
- Plan 7's warm-up build-up becomes a drill sequence from this catalog (one engine, not two).

## Rollout (each step shippable)

1. **10.1 MVP:** checkbox, ~25 drills (sequence, recovery, posture), random selection, slot after each sprint
   (and in long base phases) following the frequency rules, name + one-sentence voice and banner, power/rate nagging
   muted during the drill, separate best-run key. Experience question (local), device type with `requires` filtering.
   All texts in all UI languages, voices prefetched.
2. **10.2 Targets and figure:** per-drill target overrides, stroke-based drills, pacer figure motion range/pauses,
   coach boat alongside, frequency setting, catalog to 50+.
3. **10.3 By need:** issue → drill mapping, drill history, freshness/variety scoring.
4. **10.4 Choose myself + library:** selection UI by category, a technique library page with the explanation
   (later with animations of the figure).
5. **10.5 Measure and score:** drill checks from sensor data, feedback sentence, points, result-screen section
   “Technique drills” with outcomes. Thresholds tuned with real data (Plan 8).
6. **10.6 Programmes (later):** focus weeks (“catch week”), progression basic → advanced, drill streaks.

## Tests

- Every drill has all texts in every locale and both coach styles; cues are one sentence.
- Slot planner: never inside sprint/work/step/test, never within 20 s before a sprint, ≥ 30 s after a sprint,
  respects frequency; distance workouts too.
- Selector: no immediate repeats, category rotation, opt-in drills only when enabled, by-need picks the drill for a
  dominant issue, deterministic with a seeded random.
- Zones/coach: power and rate hints are muted during a drill; targets follow the overrides.
- Checks: synthetic stroke data for ratio, consistency, stroke-length steps, pressure ladder.

## Decisions (2026-12-14)

1. **How often:** set in the settings; the default comes from an **experience profile** asked after login
   (or once locally). See “Experience profile” and the frequency rules above.
2. **Points and ghost boat:** drills earn points; best times and the ghost boat compare only workouts with the
   same technique setting.
3. **Feet out / machine-specific drills:** kept, but gated by the device profile – RowApp is meant for all rowers.
4. **Jargon:** the coach says both the drill name and the description.

## Follow-ups in other plans

- [Plan 2](02-accounts-profile-strava.md): add the experience step and the device profile (rower type, straps, force curves) to the profile wizard.
- [Plan 4](04-database-workout-history.md): `Workout.techniqueSetting` and `Workout.drills` (JSON: id, start, duration, result).
- [Plan 5](05-ui-redesign.md): drill card (name, one sentence, strokes left) and the zone label “Technique”.
- [Plan 7](07-warmup-cooldown-drills.md): build-up warm-up/cooldown implemented as drill sequences from this catalog.

## Sources for the drill list

General coaching practice (pick drill, pause drills, legs only, ratio work, feet out), cross-checked with:
[Concept2 – Drills to improve rowing technique](https://www.concept2.com/indoor-rowers/training/technique-videos/rowing-drills),
[Hydrow – 10 rowing drills for the indoor rower](https://hydrow.com/blog/10-rowing-drills-you-can-perform-on-your-indoor-rower-and-their-benefits/),
[row2k – Erg pick drilling](https://www.row2k.com/features/5677/taking-drills-indoors-erg-pick-drilling/),
[Breaking Muscle – 3 drills for world-class rowing](https://breakingmuscle.com/practice-makes-power-3-drills-for-world-class-rowing/).
