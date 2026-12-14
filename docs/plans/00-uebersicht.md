# Ruderspiel – Pläne (Stand 14.12.2026)

| Nr. | Plan | hängt ab von | Umfang |
|---|---|---|---|
| 1 | [Architektur: Next.js + Vercel + Neon](01-architektur.md) | – | **zuerst entscheiden** |
| 2 | [Konten, Profil, Strava](02-konten-profil-strava.md) | 1 | mittel |
| 3 | [Live-Puls, Smartwatch, Apple Health](03-puls-uhr-health.md) | Stufe 1: keine; Stufe 2: 1, 4 | klein → groß |
| 4 | [Datenbank und Trainingshistorie](04-datenbank-trainingshistorie.md) | 1, 2 | mittel |
| 5 | [Trainingsansicht neu gestalten](05-ui-neugestaltung.md) | (1 empfohlen) | groß |
| 6 | [Kraftkurve live](06-live-kraftkurve.md) | Firmware-Patch | mittel |
| 7 | [Warm-up/Cooldown als Technik-Aufbau](07-warmup-cooldown-drills.md) | (5 für Figur) | klein–mittel |
| 8 | [Technik-Coach an echten Zügen abstimmen](08-coach-technik-kalibrierung.md) | 2–3 Trainings mit Zugdaten | mittel |
| 9 | [Coach-Boot als Gegner](09-coach-boot-gegner.md) | – | klein–mittel |

## Vorgeschlagene Reihenfolge

1. **Plan 1** entscheiden und Grundgerüst bauen (bestehenden Code ohne Verhaltensänderung umziehen).
2. Parallel möglich, weil unabhängig: **6** (Firmware + Live-Kraft), **8** (Daten sammeln läuft schon), **3 Stufe 1** (Pulsgurt).
3. Danach **5** (UI) zusammen mit **7** und **9**, weil sie dieselben Anzeigen betreffen.
4. **2 + 4** (Konten, Strava, Historie).
5. **3 Stufe 2** (Watch-App) zuletzt.
