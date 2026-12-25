# Plan 11 – Companion app (iPhone + Apple Watch, Android)

**Status:** Open. Replaces stage 2 of [Plan 3](03-heart-rate-watch-health.md). Stage 11.1 can start now.

## Goal

An app of our own (Expo / React Native, with native parts where needed) that does two jobs:

1. **Live heart rate like HeartCast:** the Apple Watch measures, the iPhone broadcasts it as a standard
   Bluetooth heart-rate strap (service 0x180D). The browser connects to it like to a chest strap –
   the existing code path in `src/lib/ble/heartRate.ts` stays the same.
2. **The finished workout in Apple Health / Health Connect:** one indoor rowing workout with distance, heart
   rate, kcal and (where possible) power – without a duplicate entry from the watch.

The training game itself stays in the browser. Running the game inside the app (WebView + native BLE to the
ESP32, for iPad/iPhone without Web Bluetooth) is a possible later stage, not part of this plan.

## Data flow

```
Apple Watch ──(workout mirroring, watchOS 10+)──► iPhone app ──BLE peripheral──► Browser (RowApp)
  HKWorkoutSession                                  │  0x180D heart rate  ──────►  (as today)
  HKLiveWorkoutBuilder                              │  RowApp service     ◄──────  distance, power, kcal, strokes (1 Hz)
     ▲                                              │                     ◄──────  "workout finished" + summary
     └────── forwards the rower values ─────────────┘
  saves ONE rowing workout to Apple Health at the end
```

- **Why the iPhone in the middle:** watchOS cannot act as a Bluetooth peripheral, so the watch cannot
  broadcast itself. HeartCast and similar apps work the same way.
- **Why the browser sends the values over Bluetooth:** the browser is already connected to the iPhone. A
  second, writable characteristic in the same connection carries the rower values back. No account, no
  internet and no server in the live path. (Alternative: the app signs in with Neon Auth and fetches the
  saved workout from `/api/workouts` afterwards – kept as a fallback for imports later.)
- **One workout, not two:** the watch owns the `HKWorkoutSession`. The iPhone forwards the rower values to the
  watch over the mirrored session (`sendToRemoteWorkoutSession`), and the watch adds them to its
  `HKLiveWorkoutBuilder`. When the browser reports "finished", the watch ends the session and saves.
- **Without a watch:** since iOS 26 the iPhone can run an `HKWorkoutSession` / `HKLiveWorkoutBuilder` itself.
  Then the heart rate comes from the chest strap in the browser and is sent along with the rower values;
  the iPhone saves the workout.

### RowApp BLE service on the phone (draft)

| Characteristic | Direction | Content |
|---|---|---|
| 0x2A37 Heart Rate Measurement (in 0x180D) | phone → browser, notify | bpm, RR if available (standard format) |
| `live` (custom UUID) | browser → phone, write without response, 1 Hz | elapsed s, distance m, power W, kcal, stroke count, stroke rate |
| `control` (custom UUID) | browser → phone, write | start / pause / finish + summary (total distance, avg power, kcal), workout id |
| `status` (custom UUID) | phone → browser, notify | watch connected, workout running, saved to Health ok/error |

The browser has to list the custom service under `optionalServices` in `requestDevice` and only uses it when
it is present – a normal chest strap keeps working unchanged.

## What Apple Health can store (checked in the iOS 27.3 SDK headers)

| Value | HealthKit | Note |
|---|---|---|
| Workout type | `HKWorkoutActivityType.rowing` + `HKMetadataKeyIndoorWorkout = true` | |
| Distance | `distanceRowing` (iOS 18 / watchOS 11) | cumulative, m. Before watchOS 11: the total of an `HKWorkout` saved the old way, which Fitness shows too. Samples the iPhone adds to a saved workout are not shown |
| Speed | `rowingSpeed` (iOS 18 / watchOS 11) | m/s, from the split |
| Heart rate | `heartRate` | collected by the watch itself |
| Active energy | `activeEnergyBurned` | ours, computed from watts (decision below); the watch estimate is not used |
| **Power** | **no rowing type** | only `runningPower` and `cyclingPower` exist. The average is saved as workout metadata (`RowApp average power`), which the Fitness app does not display |
| Stroke rate / count | no type | metadata only |

Health Connect (Android) is better here: `ExerciseSessionRecord` with `EXERCISE_TYPE_ROWING_MACHINE`,
`DistanceRecord`, **`PowerRecord`** (generic), `HeartRateRecord`, `ActiveCaloriesBurnedRecord`.

## Tech

| Part | Choice |
|---|---|
| App | Expo (React Native, TypeScript), development builds via `expo prebuild` / EAS; Expo Go is not enough |
| Location | `mobile/` in this repo, sharing i18n strings with the web app where possible |
| Watch app | SwiftUI, added to the Expo project with the config plugin `@bacons/apple-targets` |
| Phone as BLE peripheral | small own Expo module: Swift (`CBPeripheralManager`) and Kotlin (`BluetoothLeAdvertiser` + GATT server). Common RN BLE libraries are central-only |
| Watch ↔ phone | HealthKit workout mirroring (watch starts, iPhone is woken via `workoutSessionMirroringStartHandler`) |
| Apple Health | native in the watch app (HKLiveWorkoutBuilder); iPhone-only fallback in the Expo module |
| Health Connect | `react-native-health-connect` or a few lines in the Kotlin module |
| Wear OS (later) | small watch app that broadcasts heart rate as 0x180D directly (Plan 3, option C) |
| Distribution | Apple team `GS338K2H7M` (App Store Connect API key in the global notes), TestFlight first; Google Play internal testing |

## Risks and limits

- **Background:** iOS keeps an existing BLE connection in the background with the `bluetooth-peripheral`
  background mode, but moves the service UUIDs out of the advertisement. The browser should connect while the
  app is in the foreground; the app shows a "keep open" hint like HeartCast.
- **Power in Apple Health** may not be possible in a way the Fitness app shows (see above).
- **App review:** HealthKit apps need a clear purpose string and privacy policy; non-commercial is fine.
- **Chrome on macOS / Windows** must find the iPhone as a heart-rate device – HeartCast shows that it works,
  but check with our own advertisement early (stage 11.1).

## Stages

1. **11.1 Spike (iPhone only):** Expo app + BLE peripheral module that sends a fake heart rate as 0x180D.
   Check: RowApp in Chrome (Mac, Android, Windows) connects with the existing "connect heart rate" button,
   reconnect works, behavior with the app in the background.
2. **11.2 Watch heart rate:** Connect in the phone app starts a heart-rate-only session on the watch (an
   HKWorkoutSession), sent to the iPhone over two channels, real heart rate over 0x180D. The session runs until Stop; the
   browser's first strokes and its end only mark the part that is saved as the indoor rowing workout (since build 14, see
   `mobile/AGENTS.md`). This is the HeartCast replacement.
3. **11.3 Workout to Apple Health:** RowApp BLE service (`live`, `control`, `status`); web app sends the values
   when the phone offers the service; the watch adds distance/speed/kcal and saves one workout. Test the
   power question. Show "saved to Apple Health" in the results.
4. **11.4 iPhone without watch:** iPhone workout session (iOS 26+) with the chest-strap heart rate from the browser.
5. **11.5 Android:** same peripheral module in Kotlin, Health Connect with `PowerRecord`.
6. **11.6 Release:** TestFlight / Play internal testing, store listings in the 10 UI languages, privacy policy page.

## Decisions (2026-12-20)

- **kcal:** ours, computed from watts, is written to Health (not the watch estimate).
- **Minimum versions:** iOS 18 / watchOS 10. watchOS 10 is the oldest with workout mirroring and the last for
  Series 4/5; `distanceRowing` (watchOS 11) is only written when available, otherwise the total distance.

## Open

- Does the app need an account at all? (Not for the stages above.)
