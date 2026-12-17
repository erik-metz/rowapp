# Firmware tools (WP1000 + ESP32-S3)

## RowApp Sensor (own firmware, recommended)

`rowapp-sensor/` is RowApp's own firmware: the ESP32 only timestamps the Hall-sensor impulses and sends the
intervals over Bluetooth every 20 ms. Strokes, drag, watts, distance and the handle force are computed in the
browser (`src/lib/rower/engine.ts`), so the force curve grows on screen during the drive, and the physics (inertia,
drum radius) can change without reflashing. No FTMS: other rowing apps cannot use it.

| | |
|---|---|
| Board | ESP32-S3 with USB-UART bridge; A3144 Hall sensor on **GPIO 1** (internal pull-up), RGB LED on GPIO 48. Note: `wp1000-s3.board-profile.h` says GPIO 4, but this machine is wired to GPIO 1 (pin scan, 2026-12-18) |
| Bluetooth | name `RowApp Sensor`, service `8c7d0001-5a1e-4d2b-9c6a-2f0e5b3a7d10`; notify `…0002`: u32 index of the first impulse + up to 4 × u32 interval (µs) |
| LED | short blue blink: waiting for the app; green: connected |
| USB serial | 115200 baud, one line per second: `impulses … edges … pin … connected … sent …` (wiring check) |

```sh
arduino-cli core install esp32:esp32
arduino-cli board list    # find the port, e.g. /dev/cu.usbmodem5A790648471
arduino-cli compile -u --fqbn esp32:esp32:esp32s3 -p /dev/cu.usbmodem5A790648471 firmware/rowapp-sensor
```

The machine constants live in the app (`WP1000` in `src/lib/rower/engine.ts`: 6 impulses per revolution, inertia
0.72, drum radius 4.9 cm). **Calibrate** on the rower tile of the start page (only with the RowApp Sensor) runs a
3-minute round: 30 strokes, then let go so the flywheel coasts. It checks the stroke count against the board computer,
measures the water drag from the spin-down (changes with the water level) and shows which inertia would match the
board computer's distance; that one is only saved on request (`settings.calibration`, `src/lib/rower/calibration.ts`). Going back to ESP Rowing Monitor is just flashing it again; the app supports both.

## ESP Rowing Monitor

Files for building and calibrating [ESP Rowing Monitor](https://github.com/Abasz/ESPRowingMonitor) 7.2.0
on a Christopeit WP1000 water rower (A3144 Hall sensor, 6 magnets). Firmware binaries are not included:
the original firmware has no license for redistribution.

| File | Purpose |
|---|---|
| `wp1000.rower-profile.h` | Rower profile (machine, sensor, drag and stroke detection settings) |
| `wp1000-s3.board-profile.h` | Board profile for the ESP32-S3 |
| `platformio-env.ini` | PlatformIO environment `dynamic-wp1000-s3` that combines both profiles |
| `wp1000_settings.py` | Writes the calibration (inertia, impulses, drum radius, filters) over Bluetooth; stored in EEPROM. Inertia 0.72 since 2026-12 (was 0.328, see [docs/training-load.md](../docs/training-load.md)); redo the step test afterwards |
| `pulse-test/` | Live impulse counter in the browser (`python pulse_test.py`, then http://localhost:8765) |
| `wp1000-100-strokes.txt` | Recording of 100 strokes: one delta time between impulses (µs) per line, used for calibration |

Python tools need `pip install bleak`.
