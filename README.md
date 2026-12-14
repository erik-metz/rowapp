# RowApp

Rudertraining als Spiel für ein smartes Wasserrudergerät (Christopeit WP1000 + ESP32-S3 + Hall-Sensor
mit der Firmware [ESP Rowing Monitor](https://github.com/Abasz/ESPRowingMonitor)).

- Live-Daten und Kraftkurve per Web Bluetooth direkt im Browser
- Trainingspläne (Zeit/Strecke, Gemütlich/Moderat/Auf Zug), Stufentest mit Trainingsbereichen
- Coach-Boot, Geisterboot der Bestleistung, Sprach-Coach (freundlich oder Drill-Instructor), Metronom und Takt-Figur

## Aufbau

| Ordner | Inhalt |
|---|---|
| `src/app/` | Next.js-App (Startseite, Training) und API-Routen (`/api/tts`, `/api/auth`, …) |
| `src/lib/` | Spiellogik im Browser: `ble/` (Gerät, Simulation), `training/` (Plan, Zonen, Stufentest, Spielstand), `coach/` (Sätze, Regeln), `analysis/` (Kraftkurve), `audio/` (Stimme, Metronom), `ui/` (Canvas-Szenen) |
| `src/components/` | React-Oberfläche (Startseite, Training, Ergebnis) |
| `prisma/` | Datenbankschema und Migrationen (Neon Postgres) |
| `tests/` | Vitest – vergleicht die Module unter anderem 1:1 mit dem Prototyp |
| `docs/plans/` | Umsetzungspläne – Start: [00-uebersicht.md](docs/plans/00-uebersicht.md) |
| `prototype/` | lauffähiger Prototyp (HTML/JS + kleiner Python-Server für Sprachansagen) |
| `firmware/` | Kalibrierung, Rudergerät-Profil, Impulsanzeige, Aufnahme von 100 Zügen |

Architektur: Next.js auf Vercel, Neon Postgres, Neon Auth (Google/Apple) – siehe
[docs/plans/01-architektur.md](docs/plans/01-architektur.md). Die Trainingslogik läuft komplett im Browser;
der Server macht nur Anmeldung, Speichern und Sprachansagen.

## App starten (Next.js)

```sh
npm install                 # erzeugt auch den Prisma-Client
cp .env.example .env.local  # Neon-Verbindung und Auth eintragen
npm run dev                 # http://localhost:3000
npm test                    # Vitest
```

Sprachansagen (`/api/tts`): mit `AZURE_SPEECH_KEY`/`AZURE_SPEECH_REGION` über Azure Speech (zwischengespeichert in
Postgres), sonst optional über den lokalen Python-Server (`TTS_LOCAL_URL=http://localhost:8090`), sonst Browser-Stimme.
Ohne Gerät: „Ohne Gerät testen (Simulation)“, im Training ↑/↓ für stärker/leichter, M = Metronom, T = Takt-Figur.
Einstellungen, Historie und Zugdaten liegen weiter im Browser unter `ruderspiel.*` (kompatibel zum Prototyp).

## Prototyp starten (Referenzstand)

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
