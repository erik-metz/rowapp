# Plan 6 – Live force curve instead of after the stroke

**Status:** Open. Needs a firmware patch.

## Findings

- The firmware (ESP Rowing Monitor 7.2.0) only sends the force curve **after the stroke**, as a whole (Handle Forces).
- The raw impulse intervals (Delta Times) are batched and sent **only once per second**
  (`bleUpdateInterval = 1'000` in `bluetooth.controller.cpp`). A stroke takes ~0.8 s – so live display is impossible.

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
