/** Keep the screen awake: 1) the browser's Wake Lock API, 2) additionally a local server
 *  (prototype/server.py, forwarded via /api/awake) keeps the Mac awake with `caffeinate`. */
interface WakeLockSentinelLike { release(): Promise<void>; addEventListener(t: 'release', f: () => void): void }

export const awake = {
  lock: null as WakeLockSentinelLike | null,
  timer: null as ReturnType<typeof setInterval> | null,
  async on() {
    if (this.timer) clearInterval(this.timer);
    const ping = () => { try { fetch('/api/awake?s=150', { cache: 'no-store' }).catch(() => {}); } catch { /* no server */ } };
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
    } catch (e) { console.warn('Wake Lock not possible', e); }
  },
  off() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    try { fetch('/api/awake?s=0', { cache: 'no-store' }).catch(() => {}); } catch { /* no server */ }
    if (this.lock) { this.lock.release().catch(() => {}); this.lock = null; }
  },
  /** request again when returning to the tab (the browser releases the lock when the tab is hidden) */
  onVisibility() { if (this.timer && document.visibilityState === 'visible') this.request(); },
};
