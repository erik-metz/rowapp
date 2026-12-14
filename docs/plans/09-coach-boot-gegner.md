# Plan 9 – Coach-Boot als echter Gegner

Heute fährt das Coach-Boot stur den Plan (Zielwatt). Wunsch: es soll **anfeuern und Druck machen**, vor allem in Sprints.

## Verhalten je Abschnitt

| Abschnitt | Coach-Boot |
|---|---|
| Warm-up / Cooldown | fährt neben dir her (Abstand ≈ 0), kein Wettkampf |
| Dauerzug | fährt das Ziel; liegst du > 15 m zurück, wartet es langsam (Gummiband), liegst du weit vorne, holt es auf → bleibt in Sichtweite |
| Sprint | **Angriff**: startet 1 s früher, fährt 5–10 % über deiner aktuellen Sprintleistung (mindestens Sprintziel); in den letzten 10 s zieht es noch einmal an → du musst kämpfen, um es zu überholen |
| Belastung (Intervalle) | fährt exakt auf Ziel – „Schrittmacher“ |

- **Sieg-Momente:** Überholst du das Boot im Sprint → Banner + Ansage („Überholt! Halt ihn hinter dir!“), Bonuspunkte.
- **Attacken im Dauerzug** (Modus „Auf Zug“): alle paar Minuten 20 s Zwischenspurt des Coach-Boots, optional mitgehen.
- **Ansagen des Gegners** im gewählten Stil (Drill: „Ich krieg dich!“).
- Schwierigkeit: Aggressivität 0–3 in den Einstellungen.
- Das Geisterboot der Bestleistung bleibt unverändert (fährt exakt deine alte Fahrt nach).

## Umsetzung

1. Coach-Boot-Geschwindigkeit nicht mehr aus dem Plan berechnen, sondern als eigenes Modell mit Zielabstand je Abschnitt.
2. Reglerlogik testbar machen (Funktion `coachSpeed(state, you, segment)` mit Vitest).
3. Ansagen + Banner + Punkte; Abstand groß in der neuen UI (Plan 5).
