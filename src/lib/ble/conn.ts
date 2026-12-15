/** Connection status ("not connected", "connected to …") as a small subscribable state for React.
 *  Language-neutral: the UI turns `state` into text (`Messages['conn']`). */
export type ConnState = 'idle' | 'searching' | 'connecting' | 'connected' | 'failed' | 'lost' | 'sim';
export interface ConnStatus { state: ConnState; ok: boolean; /** device name when connected */ name?: string }

/** A connection status store; one for the rower (`conn`), one for the heart-rate strap (`hrConn`). */
export function makeConnStore() {
  let status: ConnStatus = { state: 'idle', ok: false };
  const listeners = new Set<() => void>();
  return {
    get: () => status,
    set(state: ConnState, ok = false, name?: string) {
      status = { state, ok, name };
      listeners.forEach((l) => l());
    },
    subscribe(l: () => void) {
      listeners.add(l);
      return () => { listeners.delete(l); };
    },
  };
}

export const conn = makeConnStore();
