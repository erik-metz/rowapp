/** Verbindungsanzeige („nicht verbunden“, „verbunden mit …“) als kleiner abonnierbarer Zustand für React. */
export interface ConnStatus { text: string; ok: boolean }

let status: ConnStatus = { text: 'nicht verbunden', ok: false };
const listeners = new Set<() => void>();

export const conn = {
  get: () => status,
  set(text: string, ok = false) {
    status = { text, ok };
    listeners.forEach((l) => l());
  },
  subscribe(l: () => void) {
    listeners.add(l);
    return () => { listeners.delete(l); };
  },
};
