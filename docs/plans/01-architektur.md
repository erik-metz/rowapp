# Plan 1 – Architektur (zuerst entscheiden)

## Ausgangslage

Heute läuft alles lokal auf dem Mac:

- Brave verbindet sich per **Web Bluetooth** direkt mit dem ESP32 und macht die ganze Trainingslogik:
  Plan, Coach, Kraftkurven-Analyse, Boot, Takt.
- `server.py` (Python) liefert nur die Seite und erzeugt die Sprachansagen (Piper offline, Microsoft-Stimmen online).
- Trainingsdaten liegen im Browser-Speicher (localStorage) und sind damit an diesen einen Browser gebunden.

Die **Rechenarbeit während des Trainings läuft im Browser** und soll dort bleiben: Bluetooth gibt es nur im Browser,
die Latenz muss unter 50 ms liegen, und ein Server würde nur Kosten verursachen. Der Server braucht nur:
Anmeldung, Speichern/Lesen von Trainings, Strava-Upload, Sprachansagen erzeugen und zwischenspeichern.

## Empfehlung: Next.js auf Vercel + Neon Postgres

| Baustein | Wahl | Warum |
|---|---|---|
| Web-App | **Next.js (App Router, TypeScript)** | gleicher Stack wie Dorfdüsen; Code, Komponenten, Strava-Wissen sind übertragbar |
| Hosting | **Vercel** | Seite wird statisch/edge ausgeliefert; Funktionen laufen nur kurz (Login, Speichern, Strava) → praktisch keine CPU-Kosten |
| Datenbank | **Neon Postgres** + Prisma | wie Dorfdüsen; Branch pro Feature/PR; Free-Tier reicht lange |
| Anmeldung | **Neon Auth** (gemanagtes Better Auth, direkt in Neon integriert, Benutzerdaten verzweigen mit der Datenbank) mit **Google** und **Apple**; Strava später als verknüpftes Konto | entschieden 14.12.2026; kein Clerk |
| Sprachansagen | **Azure Speech** (offizieller Dienst derselben Microsoft-Neuralstimmen, 500 000 Zeichen/Monat gratis) über eine Route, Ergebnis im Blob-Speicher zwischengespeichert | `edge-tts` ist ein inoffizieller Zugang und kann jederzeit wegfallen; feste Sätze werden nur einmal erzeugt |
| Trainingsaufzeichnung | **im Browser**, laufend in IndexedDB gesichert, am Ende (und jede Minute als Zwischenstand) hochgeladen | Training geht auch bei WLAN-Ausfall nicht verloren |
| Zeit-/Realtime | keine eigenen Server-Verbindungen nötig; für „zweiter Bildschirm/TV“ später ein Realtime-Dienst (siehe Plan 5) | Vercel kann keine dauerhaften WebSockets |

Gegen einen **Python-Server auf einem VPS** spricht: Wartung (Updates, TLS, Backups, Überwachung) liegt bei uns,
und Python bringt für die Browser-Logik nichts – die Hauptlogik ist ohnehin JavaScript. Python bleibt nur für
Werkzeuge auf dem Mac (Kalibrier-Skript, Impulsanzeige).

## Wichtige technische Grenze: Web Bluetooth

| Gerät | Web Bluetooth | Folge |
|---|---|---|
| Mac/PC mit Chrome, Edge, Brave (Flag) | ✅ | Hauptplattform |
| Android-Handy/-Tablet mit Chrome | ✅ | funktioniert ohne App |
| iPhone/iPad (Safari, alle iOS-Browser) | ❌ | braucht eine native App oder den Bluefy-Browser |
| Fernseher (Smart-TV, Chromecast) | ❌ | TV nur als **Anzeige**, gesteuert vom Mac/Tablet (Plan 5) |
| Firefox | ❌ | nicht unterstützt |

## Zielbild

```
ESP32 ──BLE──► Browser (Next.js-Client) ◄──BLE── Pulsgurt / Uhr-Brücke (Plan 3)
                    │  IndexedDB (Zwischenspeicher)
                    │  HTTPS (JSON)
                    ▼
               Vercel (Next.js-Routen)  ──► Neon Postgres
                    │                  ──► Azure Speech (+ Blob-Cache)
                    └──► Strava-API (Upload als Rudern)
```

## Umsetzungsschritte

1. Neues Repo `ruderspiel` (GitHub, privat): Next.js + TypeScript + Prisma + Neon; Vercel-Projekt mit Neon-Integration (Preview-Branches).
2. Bestehendes `app.js` in Module zerlegen, ohne Verhalten zu ändern:
   `ble/` (Geräte), `training/` (Plan, Zonen, Spielstand), `coach/` (Sätze, Regeln),
   `analysis/` (Kraftkurve), `audio/` (Stimme, Metronom), `ui/` (Canvas-Szenen).
   Das Spiel bleibt eine Client-Komponente; die Startseite wird eine normale React-Seite.
3. Tests mitnehmen: der jsdom-Smoke-Test wird zu Vitest-Tests für Plan, Zonen, Analyse und Stufentest.
4. Sprachansagen auf `/api/tts` umstellen (Azure, Cache nach Hash von Stimme+Text+Tempo).
   Lokaler Piper-Server bleibt optional für den Offline-Betrieb.
5. Danach Anmeldung (Plan 2) und Datenbank (Plan 4).

## Kosten (Größenordnung, privat)

Vercel Hobby 0 € (nur nicht-kommerziell; bei Vermarktung Pro 20 $/Monat), Neon Free 0 €,
Azure Speech F0 0 € (500 000 Zeichen/Monat, etwa 300 Trainings), Domain optional ~10 €/Jahr.

## Entscheidungen (14.12.2026)

- Next.js + Vercel (Hobby/Free) + Neon Postgres + Neon Auth.
- Eigene App, dauerhaft öffentlich erreichbar; andere dürfen sie nutzen (nicht kommerziell → Vercel Hobby ist zulässig).
- Strava-Freigabe für weitere Nutzer erst später.
- Offen: Name/Domain.

## 3D-Grafik später

- 3D rendert die **Grafikkarte im Browser**, nicht der Server → für Vercel ändert sich nichts an der Rechenlast.
- **Empfehlung: Three.js über React Three Fiber** (oder Babylon.js) statt Unity:
  läuft direkt in der Next.js-App, kleine Ladegröße (~1 MB), teilt sich Zustand und Bluetooth-Daten ohne Umweg.
- Unity geht auch (WebGL-Export = statische Dateien, typisch 20–100 MB), braucht aber eine JS↔Unity-Brücke für die
  Live-Daten, lädt lange und ist ein zweites Werkzeug. Große Unity-Dateien gehören dann in einen Blob-/CDN-Speicher
  statt ins Vercel-Deployment.
- Vorbereitung jetzt: Spiellogik und Darstellung trennen (Zustand als reines Datenobjekt pro Frame), dann kann die
  2D-Canvas-Szene später durch eine 3D-Szene ersetzt werden.
