/** localStorage with the prototype's prefix (`ruderspiel.*`), so that history, tests and stroke data are kept. */
const PREFIX = 'ruderspiel.';

export const store = {
  get<T>(k: string, d: T): T {
    try {
      const v = localStorage.getItem(PREFIX + k);
      return v == null ? d : (JSON.parse(v) as T);
    } catch {
      return d;
    }
  },
  set(k: string, v: unknown): void {
    try {
      localStorage.setItem(PREFIX + k, JSON.stringify(v));
    } catch {
      /* ignore (storage full or blocked) */
    }
  },
  remove(k: string): void {
    try {
      localStorage.removeItem(PREFIX + k);
    } catch {
      /* ignore */
    }
  },
};
