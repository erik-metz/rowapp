/** Bildschirm wach halten: 1) Wake-Lock-API des Browsers, 2) zusätzlich hält ein lokaler Server
 *  (prototype/server.py, über /api/awake weitergereicht) den Mac per `caffeinate` wach. */
interface WakeLockSentinelLike { release(): Promise<void>; addEventListener(t: 'release', f: () => void): void }

export const awake = {
  lock: null as WakeLockSentinelLike | null,
  timer: null as ReturnType<typeof setInterval> | null,
  async on() {
    if (this.timer) clearInterval(this.timer);
    const ping = () => { try { fetch('/api/awake?s=150', { cache: 'no-store' }).catch(() => {}); } catch { /* kein Server */ } };
    ping(); this.timer = setInterval(ping, 60000);
    await this.request();
  },
  async request() {
    try {
      const nav = navigator as Navigator & { wakeLock?: { request(t: 'screen'): Promise<WakeLockSentinelLike> } };
      if (nav.wakeLock && !this.lock && document.visibilityState === 'visible') {
        this.lock = await nav.wakeLock.request('screen');
        this.lock.addEventListener('release', () => { this.lock = null; });
      }
    } catch (e) { console.warn('Wake Lock nicht möglich', e); }
  },
  off() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    try { fetch('/api/awake?s=0', { cache: 'no-store' }).catch(() => {}); } catch { /* kein Server */ }
    if (this.lock) { this.lock.release().catch(() => {}); this.lock = null; }
  },
  /** beim Zurückwechseln in den Tab neu anfordern (der Browser gibt die Sperre beim Verstecken frei) */
  onVisibility() { if (this.timer && document.visibilityState === 'visible') this.request(); },
};
