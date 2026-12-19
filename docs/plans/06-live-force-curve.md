# Plan 6 – Live force curve instead of after the stroke

**Status:** Done (2026-12-17) with RowApp's own firmware instead of a patch: `firmware/rowapp-sensor` sends every
impulse interval within 20 ms, `src/lib/rower/engine.ts` does the physics in the browser (same 6-impulse regression,
so the force target stays valid), `ble/rowappSensor.ts` connects it and `ForceLive` draws the growing curve. ESP Rowing
Monitor still works (curve after the stroke). Patching ESP Rowing Monitor was dropped: it has no licence for
redistribution, and the app needs nothing but the impulses.

## Findings

- The firmware (ESP Rowing Monitor 7.2.0) only sends the force curve **after the stroke**, as a whole (Handle Forces).
- The raw impulse intervals (Delta Times) are batched and sent **only once per second**
  (`bleUpdateInterval = 1'000` in `bluetooth.controller.cpp`). A stroke takes ~0.8 s – so live display is impossible.

- What the curve shows (done, independent of this plan): the firmware computes the handle force per impulse from the
  flywheel with a regression over 6 impulses (about a quarter of the drive), and the drive ends for it when the
  handle force drops below the water resistance. A perfect stroke therefore arrives with a slow rise, a peak after
  the middle and a high end. The analysis (`analysis/curve.ts`, `targetCurve`) compares each stroke with the ideal
  stroke seen through the sensor; compared with the textbook curve, good strokes scored only 45–67 (workout of
  2026-12-17: median 47, best 67; with the sensor target: median 78, best 93). The live curve of step 2 must use
  the same regression, so the target stays valid.
- RowApp Sensor (2026-12-19): its curves come from `rower/engine.ts`, where the drive starts only once the handle
  pulls harder than the water brakes, so even a perfect stroke starts at about 40 % of its peak. The lens target above
  (starting near zero) scored the step test's strokes at a median of 19 and a perfect stroke at about 30. With the
  sensor, the target is the ideal handle force rowed through a simulated flywheel and the engine itself
  (`engineSeen`, `setCurveModel('sensor')` on connect). The same strokes now score a median of 62, and a perfect stroke 99.

## Solution

1. **Our own firmware variant** (we build it ourselves anyway, profile `wp1000`):
   send Delta Times every **50 ms** instead of every second (≈ 3 impulses per packet at 6 impulses/revolution).
   Check: Bluetooth load with two connections, no impact on stroke detection.
2. **Compute the force in the browser** – the same physics as the firmware:
   angular velocity ω from the impulse intervals, acceleration α, torque
   `M = I·α + k·ω²` (I = inertia from the calibration, k = drag factor from Extended Metrics), force `F = M / r` (r = 4.9 cm).
   Smooth like the firmware (same regression over 6 impulses).
3. The curve **grows during the stroke** from left to right over the fixed target area;
   after the stroke ends it is replaced by the official firmware curve (compare both as a check).
4. Fallback: without the new firmware, keep today's behavior (curve after the stroke).

## Risks

- Bluetooth latency (typically 30–100 ms) – not noticeable to the eye.
- With 6 impulses per revolution the curve has only ~25–40 points per stroke; enough for the shape.

## Steps

1. Firmware patch + build (local checkout of ESPRowingMonitor), flash, measure with the pulse display (`firmware/pulse-test/`).
2. Browser module `analysis/liveForce` + test against recorded strokes (compare with Handle Forces).
3. UI component `ForceLive` (Plan 5).
