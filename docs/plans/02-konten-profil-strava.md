# Plan 2 – Konten, Profil, Strava

Voraussetzung: Plan 1 (Next.js + Neon).

## Anmeldung

- **Neon Auth** (gemanagtes Better Auth) mit Google und „Mit Apple anmelden“ (Apple-Entwicklerkonto ist vorhanden:
  Services-ID + Sign-in-Key anlegen, Rückruf-URL der Vercel-Domain eintragen).
- Sitzungen in Neon; Passwörter gibt es nicht.
- Ohne Anmeldung bleibt das Spiel nutzbar (lokal); nach der Anmeldung werden lokale Trainings einmalig hochgeladen.

## Profil (Ersteinrichtung nach der Anmeldung, alles optional außer Name)

| Feld | Wofür |
|---|---|
| Anzeigename | Bestenlisten/Geisterboot anderer (später) |
| Geburtsjahr, Gewicht, Größe | kcal, W/kg, Maximalpuls-Schätzung (208 − 0,7 × Alter) |
| Ruhepuls, Maximalpuls (falls bekannt) | Pulszonen |
| Dauerleistung, letzter Stufentest | Trainingspläne (heute `settings.ref`) |
| Coach-Stil, Stimme, Tempo, Metronom | heute in `settings` |
| Gerät | ESP32-Name + Kalibrierwerte (Trägheit, Drag, Radius) – für späteren Abgleich mehrerer Geräte |

## Strava

- Eigene Strava-API-Anwendung (nicht die von Dorfdüsen mitbenutzen, sonst vermischen sich Rechte und Limits).
- OAuth mit Scope `activity:write` (+ `read`); Tokens verschlüsselt in Neon, Erneuerung über den Refresh-Token.
- Nach dem Training (Knopf oder automatisch): Server erzeugt eine **TCX-Datei** mit Zeitreihe
  (Strecke, Watt, Zugrate als „Cadence“, Puls falls vorhanden) und lädt sie über `POST /uploads` hoch;
  danach `sport_type = Rowing`, Titel z. B. „Ruderspiel · 30 min Moderat · 4,1 km“,
  Beschreibung mit Technikwert und Sprint-Ergebnissen.
- Wichtig: Neue Strava-Apps dürfen zunächst **nur vom Besitzer selbst** genutzt werden (1 Athlet).
  Für weitere Nutzer muss man bei Strava eine Erweiterung beantragen. Für den Eigengebrauch reicht das.
- Doppelte Aktivitäten vermeiden: Trägt jemand gleichzeitig eine Uhr, die auch zu Strava hochlädt,
  ergibt das zwei Aktivitäten. Lösung in Plan 3 (Uhr liefert nur Puls ins Spiel, aufgezeichnet wird nur hier).

## Schritte

1. Prisma-Schema: `User`, `Account`, `Session` (von Neon Auth verwaltet), `Profile`.
2. Anmeldeseite + Profil-Assistent (3 Schritte: Name → Körperdaten → Stufentest anbieten).
3. Einstellungen aus localStorage in das Profil übernehmen (einmalige Migration).
4. Strava verbinden/trennen in den Einstellungen; Upload-Route + TCX-Erzeuger mit Tests.
5. Datenschutz: Seite „Meine Daten“ mit Export (JSON) und Konto löschen.
