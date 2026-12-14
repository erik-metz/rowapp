# Plan 5 – Trainingsansicht neu gestalten („aus 3 m Entfernung lesbar“)

Rückmeldung aus dem ersten Training:
- Zahlen unten gut lesbar, aber die **Beschriftungen nicht**.
- Ruderfigur, laufender Punkt und Schlagzahl daneben: gut.
- Boot-Bereich links oben: zu klein.
- Kraftkurven-Bereich rechts oben: zu viel kleiner Text, keine Zeit zum Lesen.
- Wörter „Beine/Rücken/Arme“ wechseln zu schnell, um sie zu erfassen.

## Grundsätze

1. **Nichts unter 24 px** während des Trainings; Beschriftungen mindestens 40 % der Zahlengröße.
2. **Grafik statt Text:** Soll/Ist als Balken, Zeiger, Farben. Text nur für das eine wichtigste Thema.
3. **Eine Farbe = eine Bedeutung:** grün im Ziel, orange darunter/darüber, blau Erholung, violett Coach/Geist.
4. **Ruhe:** Elemente ändern sich höchstens 1× pro Zug, Ausnahme die Takt-Animation.
5. Layout für **Querformat 16:9** (Mac und Fernseher), eigene Variante für Tablet-Hochformat.

## Neues Layout (Entwurf)

```
┌───────────────────────────────────────────────────────────────┐
│ DAUERZUG 2/4        ███████░░░░ 3:12 übrig        Sprint in 0:48 │  Abschnitt + Fortschritt
├───────────────────────────────┬───────────────────────────────┤
│  RENNEN (Seitenansicht, groß)  │  KRAFT (live, groß, vereinfacht) │
│  Du ◄── 12 m ──► Coach         │  Soll-Fläche + Ist-Linie         │
│  Abstand als große Zahl        │  Beine | Rücken | Arme als        │
│                                │  3 farbige Felder, eins leuchtet │
├──────────────┬───────────┬────┴──────┬────────────┬───────────┤
│ WATT  Tacho   │ ZUGRATE    │ TAKT-FIGUR │ PULS (Ring) │ ZEIT/STRECKE│
│ Soll ▲ Ist    │ Soll ▲ Ist │ + Punkt    │ Zone 2      │             │
└──────────────┴───────────┴───────────┴────────────┴───────────┘
```

- **Watt und Zugrate als Bogen-Tacho** mit grünem Zielbereich und Zeiger (Ist) – sofort erfassbar ohne Zahl lesen.
- **Abstand zum Coach-Boot als große Zahl** („+12 m“ grün / „−8 m“ orange) statt kleiner Bootsbeschriftung.
- Rennen in **Seitenansicht** mit großen Booten; Zoom wie heute automatisch.
- **Technikhinweis**: ein großes Symbol (Bein/Rücken/Arm) + max. 4 Wörter („früher ansetzen“), Rest nur gesprochen.
- Takt-Figur: Wortwechsel nur noch „ZUG“ / „vor“; die Körperteile leuchten nur in der Figur, kein Textwechsel.
- Beschriftungen der unteren Kacheln: 0,45 × Zahlengröße, kontraststärker.
- Einstellbarer **Abstand-Modus** (normal / TV): skaliert alle Schriften.

## TV als zweiter Bildschirm (später)

Mac/Tablet bleibt mit dem ESP32 verbunden; eine zweite Seite `/anzeige/<code>` auf dem Fernseher-Browser zeigt nur die
Trainingsansicht. Datenweg: Realtime-Kanal (z. B. Ably/Pusher oder WebRTC-Datenkanal), 10 Nachrichten/s.

## Schritte

1. Design-Entwurf als klickbarer Prototyp mit Simulationsdaten (vor dem Umbau abnehmen lassen).
2. Komponenten: `Gauge` (Soll/Ist), `RaceView`, `ForceLive`, `PacerFigure`, `HeartRing`, `SegmentBar`.
3. Lesbarkeitstest: Screenshot bei 1280×720 aus 3 m Entfernung beurteilen; Mindestgrößen als Test festhalten.
