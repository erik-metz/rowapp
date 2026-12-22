import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/** Fake strap; with `companion` it also has the control characteristic of the RowApp companion app. */
function fakeStrap(companion: boolean) {
  const log: string[] = [];
  const pending: { resolve: () => void; reject: (e: Error) => void }[] = [];
  const state = { hold: false, inFlight: 0, overlap: false };
  const control = {
    writeValue: (v: Uint8Array) => {
      if (state.inFlight) state.overlap = true;
      log.push(JSON.parse(new TextDecoder().decode(v)).cmd);
      if (!state.hold) return Promise.resolve();
      state.inFlight++;
      return new Promise<void>((resolve, reject) => pending.push({
        resolve: () => { state.inFlight--; resolve(); },
        reject: (e) => { state.inFlight--; reject(e); },
      }));
    },
  };
  const measurement = Object.assign(new EventTarget(), { startNotifications: async () => {} });
  const device = Object.assign(new EventTarget(), {
    name: "fake",
    gatt: {
      connect: async () => ({
        getPrimaryService: async (u: number | string) => {
          if (typeof u === "string" && !companion) throw new Error("no such service");
          return { getCharacteristic: async () => (typeof u === "string" ? control : measurement) };
        },
      }),
    },
  });
  return { device, log, pending, state };
}

async function connect(companion: boolean) {
  const strap = fakeStrap(companion);
  vi.stubGlobal("navigator", { bluetooth: { requestDevice: async () => strap.device } });
  const mod = await import("@/lib/ble/heartRate");
  await mod.hrConnect("");
  return { ...strap, ...mod };
}

describe("Companion keepalive", () => {
  beforeEach(() => { vi.resetModules(); vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

  it("pings the companion app often enough that the heart rate never goes stale", async () => {
    const s = await connect(true);
    await vi.advanceTimersByTimeAsync(10_000);
    expect(s.log).toEqual(Array(5).fill("ping"));
    expect(s.KEEPALIVE_MS * 2).toBeLessThan(s.HR_STALE_MS);
  });

  it("does not write to a normal strap", async () => {
    const s = await connect(false);
    await vi.advanceTimersByTimeAsync(10_000);
    expect(s.hr.connected).toBe(true);
    expect(s.log).toEqual([]);
  });

  it("queues commands behind a ping in flight instead of overlapping", async () => {
    const s = await connect(true);
    s.state.hold = true;
    await vi.advanceTimersByTimeAsync(6000); // the first ping hangs, no further ones pile up
    expect(s.log).toEqual(["ping"]);
    void s.companionCommand("start");
    void s.companionCommand("end");
    await vi.advanceTimersByTimeAsync(0);
    expect(s.log).toEqual(["ping"]);
    s.pending[0].reject(new Error("failed ping"));
    await vi.advanceTimersByTimeAsync(0);
    s.pending[1].resolve();
    await vi.advanceTimersByTimeAsync(0);
    expect(s.log).toEqual(["ping", "start", "end"]);
    expect(s.state.overlap).toBe(false);
  });

  it("sends a command immediately when nothing is in flight (pagehide)", async () => {
    const s = await connect(true);
    void s.companionCommand("end");
    expect(s.log).toEqual(["end"]);
  });

  it("repeats a failed end with the next tick", async () => {
    const s = await connect(true);
    s.state.hold = true;
    void s.companionCommand("end");
    s.pending[0].reject(new Error("failed"));
    s.state.hold = false;
    await vi.advanceTimersByTimeAsync(4000);
    expect(s.log).toEqual(["end", "end", "ping"]);
  });

  it("stops on disconnect and resumes after the reconnect", async () => {
    const s = await connect(true);
    s.device.dispatchEvent(new Event("gattserverdisconnected"));
    await vi.advanceTimersByTimeAsync(1400);
    expect(s.log).toEqual([]);
    await vi.advanceTimersByTimeAsync(100 + 4000);
    expect(s.log).toEqual(["ping", "ping"]);
  });
});
