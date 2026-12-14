# Plan 4 – Datenbank und Trainingshistorie

Voraussetzung: Plan 1 und 2.

## Datenmodell (Neon Postgres, Prisma)

| Tabelle | Inhalt |
|---|---|
| `Workout` | id, userId, Start/Ende, Art (Zeit/Strecke/Test), Intensität, Dauerleistung zum Zeitpunkt, Strecke, Dauer, Züge, Ø/max Watt, Ø Zugrate, kcal, Ø/max Puls, Technikwert, Punkte, „im Ziel“, Plan (JSON), Abschnittsstatistik (JSON), stravaActivityId, Quelle/Gerät |
| `WorkoutSeries` | 1 Zeile je Training: Zeitreihen **als komprimierte Spaltenfelder** (Zeit, Strecke, Watt, Zugrate, Puls – je 1 Hz), statt Tausender Einzelzeilen |
| `WorkoutStrokes` | 1 Zeile je Training: je Zug Zeit, Watt, Zugrate, Zug-/Erholungsdauer, Technikwert, Befunde und die Kraftkurve (24 Punkte) – ebenfalls als Felder/Arrays |
| `FitnessTest` | Datum, MAP, Schwelle, Stufen, Maximalpuls/Schwellenpuls |
| `PersonalBest` | je Trainingsart die beste Fahrt (für das Geisterboot) |

Größe: ein 30-min-Training ≈ 30–60 KB → 1 000 Trainings ≈ 50 MB, gut im Neon-Free-Tier.

## Ablauf

- Während des Trainings: Client schreibt laufend nach IndexedDB; jede Minute ein Zwischenstand an `/api/workouts/{id}`
  (bricht der Browser ab, ist höchstens eine Minute weg).
- Am Ende: vollständiger Upload, Server berechnet nichts Teures, nur Zusammenfassung prüfen und speichern.
- Startseite/Historie: Liste, Wochen-/Monatssummen, Kurven je Training, Fitness-Verlauf (Stufentests, Watt-pro-Puls-Trend),
  Technik-Verlauf (welche Befunde werden seltener).
- Die heute schon gespeicherten lokalen Trainings (inkl. der neuen Zugdaten) werden beim ersten Login übernommen.

## Schritte

1. Schema + Migrationen, Neon-Branch pro Feature.
2. API-Routen (anlegen, Zwischenstand, abschließen, Liste, Detail, löschen) mit Zod-Validierung, nur eigene Daten lesbar.
3. Historie-Seite und Trainingsdetail (Zeitverlauf Watt/Puls/Zugrate, Abschnitte, beste/schlechteste Kraftkurve).
4. Geisterboot und Bestleistungen aus der Datenbank statt aus localStorage.
5. Export (JSON, TCX) und Löschen.
