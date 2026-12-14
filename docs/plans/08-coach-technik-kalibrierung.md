# Plan 8 – Technik-Coach an echten Zügen abstimmen

## Befund aus dem ersten Training (14.12.2026)

- 30 min Moderat, 654 Züge, Ø 37 W, im Ziel 75 %, **Technik-Schnitt 46/100**.
- Sehr häufig kam „mehr Druck in die Beine“ (Befund `startSlow`) – gleichzeitig lag die Leistung bei 40 W statt 33 W,
  worauf „langsamer“ kam. Widerspruch: Der Technik-Hinweis klang nach **mehr Kraft**, gemeint war **früher ansetzen**.
- Die Schwellen der Kurvenanalyse sind nur mit simulierten Kurven eingestellt. Beim Wasserrudergerät baut sich die Kraft
  physikalisch langsamer auf (Wasser muss erst beschleunigt werden, Gurt hat Spiel), außerdem wird die Kraft aus der
  Paddelwelle berechnet und hinkt etwas nach. Die Soll-Kurve (Spitze bei 40 %) ist vermutlich zu streng.

## Sofort erledigt (14.12.2026)

- „Druck“-Hinweise (zögerlicher Start, späte Spitze, Arme zu früh, frühes Abfallen) werden im **Warm-up/Cooldown nicht
  mehr angesagt** und auch nicht, wenn die Leistung schon im Ziel oder darüber liegt.
- Formulierung geändert: „Nicht stärker, nur früher. Beine gleich an der Auslage anschieben.“
- „Zu viel Leistung“ im Dauerzug erst ab +25 % (vorher +12 %).
- **Jeder Zug wird jetzt mit Kraftkurve (24 Punkte), Zug-/Erholungsdauer und Befunden gespeichert**
  (letzte 10 Trainings im Browser) – die Grundlage für die Abstimmung.

## Abstimmung

1. Nach 2–3 Trainings die gespeicherten Kurven auswerten: Verteilung von Spitzenlage, Anstieg bei 12 %, Dellen.
2. **Persönliche Soll-Kurve**: aus den besten 20 % der eigenen Züge (höchster Technikwert bei stabiler Leistung) ableiten,
   die Ideal-Form nur als Startwert nutzen. Schwellen relativ zur eigenen Streuung setzen.
3. Hinweise nur, wenn ein Befund in ≥ 4 von 6 Zügen auftritt **und** sich vom eigenen Normalzustand unterscheidet.
4. Hinweise immer mit **Was + Wie**, nie nur „mehr“: Zeitpunkt (früher/später), Reihenfolge (Beine→Rücken→Arme), Ruhe (Erholung).
5. Leistungs- und Technikhinweise nie im selben Atemzug widersprüchlich: Ist die Leistung zu hoch, keine kraftbezogenen
   Technikhinweise.
6. Sprint-Ziele: Im ersten Training wurden 75–99 W statt 47 W gefahren → Sprint-Ziel aus dem Stufentest
   (Bereich 5–6) statt fest 1,35 × Dauerleistung.

## Schritte

1. Auswerte-Skript für exportierte Trainings (Python, im Scratchpad) + Bericht.
2. `analyzeCurve` auf persönliche Referenz umbauen; Tests mit den echten Kurven.
3. Sprint-/Belastungsziele aus Stufentest-Zonen.
