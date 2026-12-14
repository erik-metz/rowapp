# RowApp

Rudertraining als Spiel für ein smartes Wasserrudergerät (Christopeit WP1000 + ESP32-S3 + Hall-Sensor
mit der Firmware [ESP Rowing Monitor](https://github.com/Abasz/ESPRowingMonitor)).

- Live-Daten und Kraftkurve per Web Bluetooth direkt im Browser
- Trainingspläne (Zeit/Strecke, Gemütlich/Moderat/Auf Zug), Stufentest mit Trainingsbereichen
- Coach-Boot, Geisterboot der Bestleistung, Sprach-Coach (freundlich oder Drill-Instructor), Metronom und Takt-Figur

## Aufbau

| Ordner | Inhalt |
|---|---|
| `docs/plans/` | Umsetzungspläne – Start: [00-uebersicht.md](docs/plans/00-uebersicht.md) |
| `prototype/` | lauffähiger Prototyp (HTML/JS + kleiner Python-Server für Sprachansagen) |
| `firmware/` | Kalibrierung, Rudergerät-Profil, Impulsanzeige, Aufnahme von 100 Zügen |

Geplante Zielarchitektur: Next.js auf Vercel, Neon Postgres, Neon Auth (Google/Apple) – siehe
[docs/plans/01-architektur.md](docs/plans/01-architektur.md).

## Prototyp starten

```sh
cd prototype
python3 -m venv tts/venv && tts/venv/bin/pip install -r requirements.txt
# optional Offline-Stimmen (Piper) nach tts/stimmen/ laden, z. B. de_DE-thorsten-high.onnx + .onnx.json
tts/venv/bin/python server.py      # http://localhost:8090
```

Browser: Chrome/Edge, oder Brave mit `brave://flags/#brave-web-bluetooth-api`.

## Firmware

ESP Rowing Monitor 7.2.0 aus dem [Original-Repo](https://github.com/Abasz/ESPRowingMonitor) bauen
(PlatformIO) mit den Profilen aus `firmware/` (`wp1000.rower-profile.h`, `wp1000-s3.board-profile.h`,
`platformio-env.ini`) und auf den ESP32-S3 flashen. Binärdateien liegen bewusst nicht in diesem Repo.

## Kalibrierung (WP1000)

6 Impulse/Umdrehung, Trägheit 0,328 kg·m², Trommelradius 4,9 cm, Sensor an GPIO1 –
Werte schreiben mit `firmware/wp1000_einstellungen.py` (benötigt `bleak`).
