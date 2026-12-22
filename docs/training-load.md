# Training load: power calibration, target watts, heart-rate zones

Reviewed after the workout of 2026-12-17 (15 min moderate on the WP1000: target 62 W in the base blocks at
22 strokes/min, reached only with maximal pulls; average 34 W, heart rate 98–115 bpm, felt very hard).

## 1. The power reads about 2–3× too low (calibration)

ESP Rowing Monitor computes power, handle force and distance from the flywheel: the drag factor k comes from the
deceleration in the recovery (k = I · d(1/ω)/dt), power = k·ω³, force = (I·α + k·ω²)/r, speed = (k/2.8)^⅓·ω.
Power and force therefore scale with the inertia I, distance with I^⅓.

`FLYWHEEL_INERTIA` was 0.328 kg·m², chosen so that 100 strokes give 700 m like the Christopeit console. The
console's distance is not a physical reference, and everything else points to a value 2–3× higher:

| Check | With I = 0.328 | Expected |
|---|---|---|
| Comparable water rowers (OpenRowingMonitor profiles: Sportstech WRX700, Topiom V2, DKN R320) | 0.328 | 0.72–0.94 |
| Step test MAP, 86 kg untrained man aged 36 | 87 W (≈ 10:30 for 2000 m) | ≈ 180–210 W (novice men 30–39: ≈ 8:15 for 2000 m) |
| Peak handle force, maximal pulls | 180–360 N | ≈ 500–900 N |
| Distance per stroke at 22 strokes/min | ≈ 7 m | ≈ 9–10 m |

With I = 0.72 (×2.2), power and force are ×2.2 and distance ×1.3: MAP ≈ 190 W, 9 m per stroke, and the
50 W of a maximal pull at 22 strokes/min read ≈ 110 W. All four checks then fit. The new value is in `firmware/wp1000_settings.py`; run it once
and then **repeat the step test**, because the steady power and all targets scale with it. Measuring the inertia
directly (drop test with a known weight on the strap) would pin it down further. With the RowApp Sensor, the
calibration round on the start page measures the water drag and shows what matching the board computer would do
to the watts, but keeps the inertia unless asked.

## 2. "Moderate" asked for too much (target watts)

The step test gives MAP; the steady power `ref` is 72 % of MAP. Rowing's training bands, in % of MAP (≈ 2000 m power):
UT2 ≈ 55–65 %, UT1 ≈ 65–75 %, AT ≈ 75–85 %, TR ≈ 85–100 %. Most training belongs in UT2 (British Rowing; Seiler).

| Plan | Base before | Base now |
|---|---|---|
| Easy | 0.75 × ref ≈ 54 % MAP (UT2) | unchanged |
| Moderate | 0.95 × ref ≈ 68 % MAP (upper UT1) | **0.85 × ref ≈ 61 % MAP** (UT2/UT1) |
| Hard work blocks | 1.15 × ref ≈ 83 % MAP (AT) | unchanged |

On a water rower, a low stroke rate needs a lot of force per stroke for the same watts. A tempo target at
22 strokes/min is limited by the muscles before the heart, so it felt very hard while the heart rate stayed low.

## 3. Heart-rate zones from the reserve (Karvonen)

The zones were % of the maximum heart rate (50–60 % = zone 1). For a maximum of 183 (208 − 0.7 × age) and a
resting heart rate of 55, zone 1 started at 92 bpm, barely above rest, so the whole workout sat in "zone 1". With the
resting heart rate from the profile, the zones now use the heart-rate reserve (Karvonen): zone 1 = 119–132,
zone 2 = 132–145, zone 3 = 145–157, zone 4 = 157–170, zone 5 above. UT2 steady state lies around zones 1–2 of the
reserve (≈ 55–70 %), UT1 around zone 3. Without a resting heart rate the zones stay % of the maximum.

Heart rate and effort can disagree when the muscles limit (low stroke rate, high force): the heart rate says "easy"
while the legs say "hard". Stroke rate and watts are the better guide for that; the heart rate shows the
cardiovascular load.

## 4. Session structure: warm-up in minutes, ramp-up, main part, cool-down

Reviewed after the workout of 2026-12-22 (10 km moderate, steady power 128 W, stopped after 5.8 km). The stroke data
showed three problems:

- **The warm-up took 10:17 instead of 7 min.** Distance workouts mapped the rowed distance onto the plan, so the
  warm-up ended only once the coach boat's warm-up distance was covered. With the build-up drill (arms only, half
  slide …) the rower made 32 W instead of the planned 70–96 W, covered far less distance, and the warm-up dragged.
- **The full main load from minute 10 to the end:** 109 W at 22 strokes/min for every steady block (110 W at first,
  81 W by the end), with no step in between. The prototype went from the warm-up straight into the main load.
- (Heart rate and drill explanations: see the companion app and Plan 10.)

What the literature and rowing practice say:

| | Recommendation | Source |
|---|---|---|
| Warm-up | 5–10 min at ≈ 40–60 % of VO₂max, ending a few minutes before the hard part | Bishop 2003 (Sports Med 33) |
| Rowing warm-up | easy strokes, half slide → full slide at 18–20 strokes/min, then a gentle rise towards UT2 | rowing workout collections |
| Steady state (UT2) | 18–22 strokes/min, ≈ 55–65 % of 2000 m power, conversational | British Rowing; ErgManiac zone guide |
| Distribution | most volume easy, few hard pieces | Seiler 2010 (IJSPP 5); British Rowing |

Now (`training/plan.ts`):

| Phase | Length | Load (share of the steady power `ref`) |
|---|---|---|
| Warm-up | 12 % of the workout in whole minutes, 3–7 min; **always on the clock**, also in distance workouts | 18 strokes/min, 45 → 60 → 70 % (moderate) |
| Ramp-up | 15 % of the main part, 2–6 min, two steps | 72 % at 18, 78 % at 20 strokes/min (moderate) |
| Main | the rest | moderate: 3 min at 78 % / 20 strokes/min, 2 min at 88 % / 22, 30 s at 125 % / 26, 30 s easy |
| Cool-down | 10 %, 2–5 min | 55 % → 40 % at 18 strokes/min |

The moderate main part keeps the average load of before (≈ 85 % of `ref`), but as a rate ladder: no piece longer than
3 minutes, the low rates first. For 128 W that is a warm-up of 58 → 77 → 90 W at 18 strokes/min, a ramp-up of 92 and
100 W, then 100 / 113 / 160 W blocks. Distance workouts: after the warm-up, the distance still to go is spread over the
rest of the plan (`Game.planTime`), so the plan still ends at the finish line. Workouts under 15 min keep the short
rule (20 % warm-up, no ramp-up).

## Sources

- OpenRowingMonitor rower profiles: https://github.com/JaapvanEkris/openrowingmonitor/blob/main/config/rowerProfiles.js
- ESP Rowing Monitor 7.2.0 source (`stroke.service.cpp`: torque = I·α + k·ω²): https://github.com/Abasz/ESPRowingMonitor
- GB Rowing Team training matrix (heart-rate reserve, bands): https://plus.britishrowing.org/wp-content/uploads/2023/01/GBRowingTeam_TrainingMatrix.pdf
- British Rowing, training intensity distribution: https://plus.britishrowing.org/2023/02/13/designing-an-elite-rowing-training-programme-3-training-intensity-distribution/
- Concept2 2000 m age-group standards (secondary): https://www.boxrox.com/?p=254802
- Bishop D. Warm up II: performance changes following active warm up and how to structure the warm up. Sports Med 2003;33(7):483–498.
- Seiler S. What is best practice for training intensity and duration distribution in endurance athletes? Int J Sports Physiol Perform 2010;5(3):276–291.
- Steady-state rowing workouts with warm-up structure: https://rowingworkouts.org/workouts/25-minute-continuous-steady-state-rowing-workout
- Indoor rowing training zones (UT2 18–20 strokes/min): https://ergmaniac.com/blog/indoor-rowing-training-zones-explained
