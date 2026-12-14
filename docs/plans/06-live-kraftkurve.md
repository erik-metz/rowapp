# Plan 6 – Kraftkurve live statt nach dem Zug

## Befund

- Die Firmware (ESP Rowing Monitor 7.2.0) schickt die Kraftkurve erst **nach dem Zug** als Ganzes (Handle Forces).
- Die Roh-Impulsabstände (Delta Times) kommen gesammelt **nur einmal pro Sekunde**
  (`bleUpdateInterval = 1'000` in `bluetooth.controller.cpp`). Ein Zug dauert ~0,8 s – live ist damit nicht möglich.

## Lösung

1. **Eigene Firmware-Variante** (wir bauen sie ohnehin selbst, Profil `wp1000`):
   Delta Times alle **50 ms** senden statt jede Sekunde (≈ 3 Impulse pro Paket bei 6 Impulsen/Umdrehung).
   Prüfen: Bluetooth-Last bei zwei Verbindungen, keine Auswirkung auf die Zugerkennung.
2. **Im Browser die Kraft selbst berechnen** – dieselbe Physik wie die Firmware:
   Winkelgeschwindigkeit ω aus den Impulsabständen, Beschleunigung α, Drehmoment
   `M = I·α + k·ω²` (I = 0,328, k = Drag-Faktor aus Extended Metrics), Kraft `F = M / r` (r = 4,9 cm).
   Glätten wie die Firmware (gleiche Regression über 6 Impulse).
3. Die Kurve **wächst während des Zugs** von links nach rechts über die feste Soll-Fläche;
   nach Zugende wird sie durch die offizielle Firmware-Kurve ersetzt (zur Kontrolle beide vergleichen).
4. Fallback: ohne neue Firmware weiter wie heute (Kurve nach dem Zug).

## Risiken

- Zeitversatz Bluetooth (typisch 30–100 ms) – für das Auge unkritisch.
- Bei 6 Impulsen pro Umdrehung hat die Kurve nur ~25–40 Punkte je Zug; reicht für die Form.

## Schritte

1. Firmware-Patch + Build (`scratchpad/src/ESPRowingMonitor`), flashen, mit der Impulsanzeige messen.
2. Browser-Modul `analysis/liveForce` + Test gegen aufgezeichnete Züge (Vergleich mit Handle Forces).
3. UI-Komponente `ForceLive` (Plan 5).
