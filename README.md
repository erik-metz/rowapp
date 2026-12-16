# RowApp

Rowing training as a game for a smart water rower (Christopeit WP1000 + ESP32-S3 + Hall sensor
running the [ESP Rowing Monitor](https://github.com/Abasz/ESPRowingMonitor) firmware).

- Live data and force curve over Web Bluetooth, directly in the browser
- Training plans (time/distance; easy/moderate/hard), step test with training zones
- Coach boat, ghost boat of your personal best, voice coach (friendly or drill instructor), metronome and pacer figure

The app UI is becoming multilingual: English, German, Spanish, French, Italian, Portuguese, Dutch, Polish,
Chinese (Simplified) and Japanese (`en`, `de`, `es`, `fr`, `it`, `pt`, `nl`, `pl`, `zh-Hans`, `ja`).

## Layout

| Folder | Contents |
|---|---|
| `src/app/` | Next.js app (home, training) and API routes (`/api/tts`, `/api/auth`, …) |
| `src/lib/` | Game logic in the browser: `ble/` (device, simulation), `training/` (plan, zones, step test, score), `coach/` (phrases, rules), `analysis/` (force curve), `audio/` (voice, metronome), `ui/` (canvas scenes) |
| `src/components/` | React UI (home, training, results) |
| `prisma/` | Database schema and migrations (Neon Postgres) |
| `tests/` | Vitest – among other things, compares the modules 1:1 with the prototype |
| `docs/plans/` | Implementation plans – start with [00-overview.md](docs/plans/00-overview.md) |
| `prototype/` | Working prototype (HTML/JS + small Python server for voice prompts), frozen German reference – see [prototype/README.md](prototype/README.md) |
| `firmware/` | Calibration, rower profile, pulse display, recording of 100 strokes |
| `hardware/` | 3D-printable magnet ring for the Hall sensor (STL, STEP, build123d source) |

Architecture: Next.js on Vercel, Neon Postgres, Neon Auth (Google/Apple) – see
[docs/plans/01-architecture.md](docs/plans/01-architecture.md). All training logic runs in the browser;
the server only handles sign-in, storage and voice prompts.

## Run the app (Next.js)

```sh
npm install                 # also generates the Prisma client
cp .env.example .env.local  # fill in the Neon connection and auth settings
npm run dev                 # http://localhost:3000
npm test                    # Vitest
```

Voice prompts (`/api/tts`): with `AZURE_SPEECH_KEY`/`AZURE_SPEECH_REGION` via Azure Speech (cached in
Postgres), otherwise optionally via the local Python server (`TTS_LOCAL_URL=http://localhost:8090`), otherwise the browser voice.
Without a device: use the simulation button on the home page; during training ↑/↓ = harder/easier, M = metronome, T = pacer figure.
Settings, history and stroke data are still stored in the browser under `ruderspiel.*` (compatible with the prototype).

## Run the prototype (reference version)

```sh
cd prototype
python3 -m venv tts/venv && tts/venv/bin/pip install -r requirements.txt
# optional offline voices (Piper) into tts/stimmen/, e.g. de_DE-thorsten-high.onnx + .onnx.json
tts/venv/bin/python server.py      # http://localhost:8090
```

Browser: Chrome/Edge, or Brave with `brave://flags/#brave-web-bluetooth-api`.

## Firmware

Build ESP Rowing Monitor 7.2.0 from the [original repo](https://github.com/Abasz/ESPRowingMonitor)
(PlatformIO) with the profiles in `firmware/` (`wp1000.rower-profile.h`, `wp1000-s3.board-profile.h`,
`platformio-env.ini`) and flash it to the ESP32-S3. Binaries are intentionally not part of this repo.

## Magnet ring

The Hall sensor counts magnets in a split ring on the flywheel shaft: [hardware/magnet-ring](hardware/magnet-ring).
For other shafts and magnets, the app page `/build` generates the ring in the browser and downloads an STL.

## Calibration (WP1000)

6 impulses/revolution, inertia 0.328 kg·m², drum radius 4.9 cm, sensor on GPIO1 –
write the values with `firmware/wp1000_settings.py` (requires `bleak`).
Live pulse display for checking the sensor: `firmware/pulse-test/pulse_test.py`.
