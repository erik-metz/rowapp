# Plan 3 – Live heart rate, smartwatch, Apple Health / Health Connect

**Status:** Stage 1 done (chest strap). Stage 2 (watch + phone app) is now [Plan 11](11-mobile-app.md), built with Expo.

## The core problem

A Mac/PC browser has **no access to Apple Health or Health Connect**. That data only exists in
apps on the iPhone or Android device. And an **Apple Watch does not broadcast its heart rate as a standard
Bluetooth heart rate signal** – neither to the browser nor to the ESP32. (Using the ESP32 as a middleman
doesn't help: it would have the same problem and would also need firmware changes.)

## What data a watch can contribute

| Data | Use while rowing | Live? |
|---|---|---|
| **Heart rate** (1/s) | load, heart rate zones, recovery between sprints, fitness trend (watts per heartbeat) | yes |
| RR intervals (time between beats) | HRV, recovery (only reliable with a chest strap) | yes (strap) |
| **Wrist acceleration/rotation** (50–100 Hz) | hand path: handle height, arms bending too early, hand speed in the recovery ("hands away first") | yes, only with our own watch app |
| Active kcal | more accurate than the estimate from watts | afterwards |
| Heart rate recovery 1 min after the workout | fitness indicator | afterwards |
| VO₂max (Apple) | only estimated from outdoor walking/running, not from rowing | no |

## Options for live heart rate

| | Approach | Effort | Assessment |
|---|---|---|---|
| A | **Bluetooth chest strap** (e.g. Polar H10, Garmin HRM, ~€60–90) → browser directly via Web Bluetooth (standard heart rate service 0x180D). The ESP32 allows 2 connections; the browser can hold both devices at once. | small (1–2 days) | **Recommended to start**: most accurate heart rate, incl. RR, no app needed |
| B | **Apple Watch + a small watch app of our own**: starts a rowing workout on the watch, sends heart rate (and motion data) to the iPhone; the iPhone app forwards it live to the browser – over the internet (realtime channel via our server) or via Bluetooth (the iPhone acts as a heart rate strap). At the end the watch writes the workout with our distance to **Apple Health**. | large (native Swift app, App Store review) | best result for Apple users: live heart rate + Health entry + wrist sensors |
| C | **Wear OS watch**: small app that broadcasts heart rate as a standard Bluetooth heart rate strap → browser as in A; the Android app writes to **Health Connect** | medium | later, if Android users join |
| D | Existing apps that let the Apple Watch act as a heart rate strap (e.g. "HeartCast", "BlueHeart") → browser as in A | very small | good for trying things out, but third-party app and battery drain |

## Recommendation in stages

1. **Stage 1 (now, no app):** chest strap support in the browser (service 0x180D). For testing with the Apple Watch,
   option D. Heart rate is saved with the workout and uploaded to Strava.
   **Apple Health gets the workout via Strava** if "Health" is enabled in the Strava app
   (check on the actual account first that uploaded activities arrive there).
2. **Stage 2:** watch + iPhone app (Swift) as a "sensor companion": heart rate + wrist motion live,
   workout in Apple Health with distance/kcal from our workout. The Dorfdüsen app then picks it up
   automatically.
3. **Stage 3 (optional):** tablet app. iPad has no Web Bluetooth – either wrap the game in a native shell
   (Capacitor/Expo with a Bluetooth module) or rely on Android tablets with Chrome (works without an app).

## How the watch/iPhone app passes its data to the browser (stage 2)

**Recommendation: locally via Bluetooth, with the iPhone acting as a standard heart rate strap.**

```
Apple Watch ──(workout mirroring, iOS 17+)──► iPhone app ──BLE, heart rate service 0x180D──► Browser
      │                                              │
      └── saves the rowing workout to                └── after the workout fetches the summary (distance, kcal)
          Apple Health at the end                        via our API and attaches it to the Health workout
```

- The browser treats the iPhone exactly like a chest strap → **one code path** for strap, Wear OS watch and iPhone.
- No internet needed, ~1 s delay, no database in the live path.
- Limitation: the iPhone app must stay open during the workout (iOS does not broadcast reliably in the background).
- Additional watch data (wrist motion) via a separate, additional Bluetooth characteristic of the iPhone app.

**Alternative over the internet** (if Bluetooth doesn't work or the browser runs on another device, e.g. a TV):
the iPhone app and the browser join the same **realtime channel** (Ably/Pusher or similar; Vercel itself does not hold
long-lived connections). Security: both are signed in with the same account; our server issues a short-lived channel
key for each workout (only this user, only this workout, valid ~2 h); transport over TLS.
Not via the database: writing and reading 1 value per second would be slow and expensive.

The workout including the heart rate series is **saved** once at the end by the browser via the API into Neon (Plan 4).
The apps sign in with the same Neon Auth account (token in the API request, HTTPS only).

## Data format for heart rate in a workout

Time series `hr: [[t_s, bpm], …]` (1 Hz) and optionally `rr: [[t_s, ms], …]`; wrist data (stage 2) as a
separate series summarized per stroke (handle height profile, moment the arms bend), not as raw data.

## Steps for stage 1

1. Extend the BLE module with "connect heart rate monitor" (second button on the home page, automatic reconnect).
2. Display: heart rate + zone as a large tile and a colored ring; heart rate curve in the results.
3. Coach rules: heart rate cap during warm-up/steady state ("easy, heart rate 152"), wait for recovery between sprints.
4. Extend the step test with heart rate: determine max heart rate and threshold heart rate.
