# Firmware tools (WP1000 + ESP32-S3)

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
