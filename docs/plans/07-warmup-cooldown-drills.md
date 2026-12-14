# Plan 7 – Warm-up und Cooldown als Technik-Aufbau

Wunsch: Warm-up langsam aufbauen statt „mehr Druck“ – klassische Aufbau-Übung:

| Stufe | Bewegung | Züge |
|---|---|---|
| 1 | nur Arme (Beine gestreckt, Oberkörper leicht zurück) | 10 |
| 2 | Arme + Oberkörper | 10 |
| 3 | Viertel-Rollbahn | 10 |
| 4 | halbe Rollbahn | 10 |
| 5 | ganze Rollbahn, locker | Rest des Warm-ups |

Cooldown: umgekehrt (ganze Bahn locker → halbe → Oberkörper+Arme → nur Arme), danach Dehnhinweise.

## Umsetzung

- **Zählt Züge, nicht Sekunden:** Der Zugzähler kommt vom ESP32; jede Stufe endet nach 10 Zügen.
- **Die Takt-Figur zeigt die jeweilige Bewegung** (nur Arme, mit Oberkörper, Viertel-/halbe/ganze Bahn) – die Animation
  aus Plan 5 bekommt dafür einen Bewegungsumfang-Parameter.
- **Ansage je Stufe** („Stufe 2: Oberkörper dazu. Zehn Züge.“), dazwischen nur Zählen der letzten 3 Züge.
- **Keine Watt-Ziele** im Warm-up/Cooldown, nur Takt (18–20) und ein Richtwert.
- **Prüfung, ob die Stufe stimmt:** Die Zuglänge wird aus Energie pro Zug geschätzt (heute `strokeLen`):
  nur Arme ≈ 30–40 % der vollen Länge, ganze Bahn 100 %. Weicht sie stark ab, freundlicher Hinweis
  („nur die Arme, Beine bleiben gestreckt“). Schwellen mit echten Zügen abgleichen.
- Kraftkurve im Warm-up: nur Form beurteilen (gleichmäßig, keine Delle), **nie „mehr Druck“**.

## Schritte

1. Neuer Abschnittstyp `drill` mit `stage` und `strokes` statt Dauer im Plan.
2. Abschnittswechsel nach Zugzahl; Zeitleiste zeigt Stufen.
3. Figur-Bewegungsumfang je Stufe; Sätze für freundlich/Drill.
4. Einstellbar: „Technik-Warm-up“ an/aus, Länge (kurz 3 Stufen / normal 5 Stufen).
