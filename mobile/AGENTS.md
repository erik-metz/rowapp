This is an Expo/React Native mobile application. Prioritize mobile-first patterns, performance, and cross-platform compatibility.

## Expo has changed — do not trust your training data

Expo ships breaking changes every SDK release. APIs you remember are likely renamed, moved, or removed. Before writing any code that touches an Expo, EAS, or React Native API:

1. Read the major version of the `expo` package in `package.json`.
2. Fetch the matching versioned docs: `https://docs.expo.dev/versions/v<major>.0.0/`
3. For anything else, fetch https://docs.expo.dev/llms.txt — an index of all Expo docs with corrections to common LLM misconceptions. Follow its links to the specific page you need; never answer from memory.

## Commands

Use `bunx` instead of `npx` if the project uses bun (`bun.lock` present).

```bash
npx expo install <package>  # ALWAYS use instead of npm/yarn/pnpm/bun add — resolves SDK-compatible versions
npx expo start              # start the dev server
npx expo lint               # lint
npx tsc --noEmit            # typecheck
npx expo-doctor             # diagnose dependency and config issues
npx expo install --fix      # fix incompatible package versions
```

Run lint and typecheck before declaring any task done.

## RowApp companion app

See [../docs/plans/11-mobile-app.md](../docs/plans/11-mobile-app.md). The phone broadcasts the Apple Watch heart
rate as a standard Bluetooth heart-rate strap (GATT 0x180D) so the RowApp web app can connect to it. **Only the RowApp browser starts and ends workouts.** The phone app
is one screen: Connect (start broadcasting + HealthKit access + check that a watch is paired and RowApp is installed
on it via WatchConnectivity + a heart-rate-only **pulse session** on the watch), then the heart rate and Stop (stop
broadcasting, end the pulse session). Watch apps only get a continuous heart rate during an HKWorkoutSession, so the
pulse session is one too, but it is always discarded, never saved. Neither button starts, ends or saves a workout.
The browser's "start" replaces the pulse session with the **workout session** (a session's start date is fixed);
its "end" saves the workout, and while Connect is on the watch goes back to the pulse session. The mode travels in
the configuration's location type (`WatchMode`: `.unknown` = pulse, `.indoor` = workout). The watch app has no
buttons. The app does not keep the screen on.

- `targets/watch/`: Apple Watch app (SwiftUI, via `@bacons/apple-targets`): indoor rowing workout, heart rate
  mirrored to the iPhone (`WorkoutManager.swift`). `modules/hr-peripheral/ios/WatchLink.swift` receives it on the
  phone and forwards it natively to the Bluetooth service, also with the app in the background.
- `targets/widget/`: Live Activity (heart rate on the lock screen and in the Dynamic Island). It accompanies the watch
  session (`modules/hr-peripheral/ios/HeartRateActivity.swift`): iOS gives the phone app only 10 seconds in the
  background to start one when a mirrored session arrives (WWDC23, session 10023). It starts with Connect or a
  mirrored session, stays through pulse/workout switches and ends when nothing runs or is wanted any more.
- `App.tsx`: the single screen. If more screens are added, switch to Expo Router (`src/app/`).
- `modules/hr-peripheral/`: local Expo module, Swift (`CBPeripheralManager`) and Kotlin (GATT server + advertiser).
  The phone resends the last heart rate every second while it is at most 10 s old, like a chest strap (the browser
  shows "--" after 5 s of silence).
- Background: `UIBackgroundModes` is `bluetooth-peripheral` only. `workout-processing` would keep the app running
  with the mirrored session, but App Store Connect rejected the upload with it ("invalid value"). In the workout of
  2026-12-22 the heart rate reached the browser for only 22 of 673 strokes; the iPhone screen had gone dark after
  about a minute, so iOS most likely suspended the app. Therefore the web app writes `{"cmd":"ping"}` every 2 s
  (`KEEPALIVE_MS`): an incoming Bluetooth write wakes the app, which answers with the last heart rate. The Live Activity is
  the second safeguard. Neither is confirmed on a device yet. Never keep the screen on instead. When the mirrored session cannot carry a heart rate, the watch sends it over WatchConnectivity
  (`sendHeartRateFallback`, only while the phone is reachable, never queued).
- `src/i18n.ts`: UI strings in the same 10 languages as the web app; `locales/*.json`: iOS permission texts.
- `scripts/icon.swift`: draws the app icons (`swift scripts/icon.swift assets`).
- Browser link: besides 0x180D the phone offers the RowApp companion service (`COMPANION_UUID` in
  `src/lib/ble/heartRate.ts` of the web app). The web app writes `{"cmd":"start"}` on the first strokes and
  `{"cmd":"end"}` when the workout finishes or is ended (also on closing the tab); the phone then starts/ends the
  Apple Watch workout. An undelivered "end" is resent with the next ping
  or after the reconnect. `{"cmd":"ping"}` only wakes the app; unknown commands must stay ignored on the phone.
- Ending: the browser's "end" goes over every channel (stop the mirrored session, "end" over it, and "end" over
  WatchConnectivity with a timestamp so a queued message cannot end a later workout), so it also arrives when the
  mirroring broke. "end" only ends a workout and "stop" only a pulse session. Safety nets when the browser is
  gone: the phone ends the watch workout after 3 minutes without a connected browser
  (`WatchLink.workoutOrphanTimeout`, also after Stop in the app) and stops a pulse session after 20 minutes without
  one (`pulseOrphanTimeout`, like Stop); the watch ends either after 5 minutes without the iPhone
  (`WorkoutManager.orphanTimeout`). When nothing follows (no pulse session after a workout) the watch app
  quits itself (`exit(0)` in `WorkoutManager.closeApp`, watchOS has no API to close an app), so the clock face
  shows instead of the idle screen. The phone re-reads the native state
  whenever it returns to the foreground, since events sent in the background can be missed.
- Bundle id / package: `app.openrowapp` (Apple team `GS338K2H7M`).

## Building

Builds are local (no EAS account). Native code changes need a new build; Expo Go cannot run this app.

```bash
npm run typecheck
scripts/ios-testflight.sh   # prebuild, archive, upload to TestFlight (App Store Connect API key, see global notes)
```

Export uses manual signing (the API key, role App Manager, may not use cloud signing): the local "Apple Distribution"
certificate and the App Store profiles "RowApp App Store", "RowApp Watch App Store" and "RowApp Widget App Store". When a capability changes
(entitlements), those profiles become invalid: delete and recreate them with `scripts/asc.mjs` (`/v1/profiles`,
type `IOS_APP_STORE`) and copy `profileContent` to `~/Library/Developer/Xcode/UserData/Provisioning Profiles/<uuid>.mobileprovision`.

**Over-the-air updates** (EAS Update, project `@metzmade/rowapp`, channel `production`): JS/asset-only changes ship
without TestFlight via `npx eas-cli@latest update --channel production --message "…"`. The runtime version is the
project fingerprint, so an update only reaches builds with the same native code; any native change (Swift, Kotlin,
watch app, config plugins, native dependencies) needs a new store build. The app applies a downloaded update at
once unless the browser is connected or a watch workout runs (then on the next start).

Bump `ios.buildNumber` / `android.versionCode` in `app.json` before each upload.
Bluetooth peripheral mode does not work in the iOS Simulator; test on a phone via TestFlight.

## Rules

- If `ios/` and `android/` directories do not exist, they are generated (Continuous Native Generation). Never create or edit them by hand — configure native behavior in `app.json` and config plugins.
- Expo Go only includes its bundled native modules. After adding a library with native code, the app needs a development build: `npx expo run:ios|android` locally, or `eas build --profile development`.
- Prefer recommended Expo modules over third-party libraries, and check your available skills before adding dependencies. Docs: https://docs.expo.dev/versions/latest/index.md
