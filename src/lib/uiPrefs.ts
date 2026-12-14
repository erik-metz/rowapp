/** Darstellungs-Einstellungen und Frame-Hook (kein Spielzustand). */
export const uiPrefs = {
  /** Takt-Figur sichtbar (Taste T) */
  pacerShow: true,
  onPacer: (_show: boolean) => {},
  togglePacer() { this.pacerShow = !this.pacerShow; this.onPacer(this.pacerShow); },
};

/** Wird nach jedem Spiel-Tick aufgerufen, solange ein Training läuft (Anzeige zeichnen). */
export const frameHooks = { onFrame: () => {} };
