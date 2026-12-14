/** localStorage mit dem Präfix des Prototyps (`ruderspiel.*`), damit Historie, Tests und Zugdaten erhalten bleiben. */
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
      /* egal */
    }
  },
};
