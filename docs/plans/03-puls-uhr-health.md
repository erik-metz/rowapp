# Plan 3 – Live-Puls, Smartwatch, Apple Health / Health Connect

## Das Grundproblem

Ein Mac/PC-Browser hat **keinen Zugriff auf Apple Health oder Health Connect**. Diese Daten gibt es nur in
Apps auf dem iPhone bzw. Android-Gerät. Und eine **Apple Watch sendet ihren Puls nicht als normales
Bluetooth-Pulssignal** – weder an den Browser noch an den ESP32. (Den ESP32 als Vermittler zu nehmen
bringt nichts: er hätte dasselbe Problem und müsste zusätzlich Firmware ändern.)

## Welche Daten eine Uhr beitragen kann

| Daten | Nutzen beim Rudern | live möglich? |
|---|---|---|
| **Puls** (1/s) | Belastung, Pulszonen, Erholung zwischen Sprints, Fitness-Trend (Watt pro Herzschlag) | ja |
| RR-Intervalle (Herzschlagabstände) | HRV, Erholung (nur Brustgurt zuverlässig) | ja (Gurt) |
| **Handgelenk-Beschleunigung/Drehung** (50–100 Hz) | Handweg: Höhe des Griffs, ob die Arme zu früh beugen, Tempo der Hände in der Erholung („Hände zuerst raus“) | ja, nur mit eigener Uhren-App |
| Aktive kcal | genauer als die Schätzung aus Watt | nachträglich |
| Puls-Erholung 1 min nach dem Training | Fitness-Indikator | nachträglich |
| VO₂max (Apple) | nur aus Gehen/Laufen im Freien geschätzt, beim Rudern nicht | nein |

## Optionen für den Live-Puls

| | Weg | Aufwand | Bewertung |
|---|---|---|---|
| A | **Bluetooth-Brustgurt** (z. B. Polar H10, Garmin HRM, ~60–90 €) → Browser direkt per Web Bluetooth (Standard-Pulsdienst 0x180D). Der ESP32 erlaubt 2 Verbindungen, der Browser kann beide Geräte gleichzeitig halten. | klein (1–2 Tage) | **Empfehlung für den Start**: genauester Puls, inkl. RR, keine App nötig |
| B | **Apple Watch + kleine eigene Watch-App**: startet ein Rudern-Workout auf der Uhr, schickt Puls (und Bewegungsdaten) ans iPhone; die iPhone-App leitet live an den Browser weiter – über das Internet (Realtime-Kanal über unseren Server) oder per Bluetooth (iPhone tritt als Pulsgurt auf). Am Ende schreibt die Uhr das Workout mit unserer Strecke in **Apple Health**. | groß (native Swift-App, App-Store-Prüfung) | bestes Endergebnis für Apple-Nutzer: Puls live + Health-Eintrag + Handgelenk-Sensorik |
| C | **Wear OS-Uhr**: kleine App, die den Puls als Standard-Bluetooth-Pulsgurt sendet → Browser wie bei A; Android-App schreibt nach **Health Connect** | mittel | später, falls Android-Nutzer dazukommen |
| D | Fertige Apps, die die Apple Watch als Pulsgurt senden lassen (z. B. „HeartCast“, „BlueHeart“) → Browser wie bei A | sehr klein | gut zum Ausprobieren, aber fremde App und Akku |

## Empfehlung in Stufen

1. **Stufe 1 (sofort, ohne App):** Pulsgurt-Unterstützung im Browser (Dienst 0x180D). Für die Apple Watch zum
   Testen Option D. Puls wird mit dem Training gespeichert und nach Strava hochgeladen.
   **Apple Health bekommt das Training über Strava**, wenn in der Strava-App „Health“ freigegeben ist
   (vorher am konkreten Konto prüfen, ob hochgeladene Aktivitäten dort ankommen).
2. **Stufe 2:** Watch- + iPhone-App (Swift) als „Sensor-Begleiter“: Puls + Handgelenk-Bewegung live,
   Workout in Apple Health mit Strecke/kcal aus unserem Training. Die Dorfdüsen-App liest das dann
   automatisch mit ein.
3. **Stufe 3 (optional):** Tablet-App. iPad kann kein Web Bluetooth – entweder das Spiel in eine native Hülle
   (Capacitor/Expo mit Bluetooth-Modul) packen oder auf Android-Tablets mit Chrome setzen (geht ohne App).

## Wie die Watch-/iPhone-App ihre Daten an den Browser gibt (Stufe 2)

**Empfehlung: lokal per Bluetooth, das iPhone tritt als Standard-Pulsgurt auf.**

```
Apple Watch ──(Workout-Spiegelung, iOS 17+)──► iPhone-App ──BLE, Pulsdienst 0x180D──► Browser
      │                                              │
      └── speichert am Ende das Rudern-Workout       └── holt nach dem Training die Zusammenfassung (Strecke, kcal)
          in Apple Health                                über unsere API und hängt sie an das Health-Workout
```

- Der Browser behandelt das iPhone genau wie einen Brustgurt → **ein Code-Weg** für Gurt, Wear-OS-Uhr und iPhone.
- Kein Internet nötig, Verzögerung ~1 s, keine Datenbank im Live-Pfad.
- Einschränkung: Die iPhone-App muss während des Trainings geöffnet sein (iOS sendet im Hintergrund nicht zuverlässig).
- Zusätzliche Uhr-Daten (Handgelenk-Bewegung) über eine eigene, zusätzliche Bluetooth-Eigenschaft der iPhone-App.

**Alternative über das Internet** (falls Bluetooth nicht klappt oder der Browser auf einem anderen Gerät läuft, z. B. TV):
iPhone-App und Browser treten demselben **Realtime-Kanal** bei (Ably/Pusher o. ä.; Vercel selbst hält keine
dauerhaften Verbindungen). Absicherung: Beide sind mit demselben Konto angemeldet; unser Server gibt für jedes Training
einen kurzlebigen Kanal-Schlüssel (nur dieser Nutzer, nur dieses Training, ~2 h gültig) aus; Übertragung per TLS.
Nicht über die Datenbank: 1 Wert pro Sekunde schreiben und abfragen wäre langsam und teuer.

**Gespeichert** wird das Training samt Pulsreihe einmal am Ende vom Browser über die API in Neon (Plan 4).
Die Apps melden sich mit demselben Neon-Auth-Konto an (Token in der API-Anfrage, nur HTTPS).

## Datenformat für Puls im Training

Zeitreihe `hr: [[t_s, bpm], …]` (1 Hz) und optional `rr: [[t_s, ms], …]`; Handgelenk (Stufe 2) als
eigene Zeitreihe je Zug zusammengefasst (Griffhöhe-Profil, Armbeugung-Zeitpunkt), nicht als Rohdaten.

## Schritte Stufe 1

1. BLE-Modul um „Pulsmesser verbinden“ erweitern (zweiter Knopf auf der Startseite, automatische Wiederverbindung).
2. Anzeige: Puls + Zone als große Kachel und farbiger Ring; Pulskurve im Ergebnis.
3. Coach-Regeln: Pulsobergrenze im Warm-up/Dauerzug („ruhiger, Puls 152“), Erholung zwischen Sprints abwarten.
4. Stufentest um Puls erweitern: Maximalpuls und Puls an der Schwelle bestimmen.
