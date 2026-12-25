import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/** Fake strap; with `companion` it also has the control characteristic of the RowApp companion app. */
function fakeStrap(companion: boolean, status?: object) {
  const log: string[] = [], sent: Record<string, unknown>[] = [];
  const pending: { resolve: () => void; reject: (e: Error) => void }[] = [];
  const state = { hold: false, inFlight: 0, overlap: false, disconnects: 0 };
  const control = {
    writeValue: (v: Uint8Array) => {
      if (state.inFlight) state.overlap = true;
      sent.push(JSON.parse(new TextDecoder().decode(v)));
      log.push(sent.at(-1)!.cmd as string);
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
      disconnect: () => { state.disconnects++; device.dispatchEvent(new Event("gattserverdisconnected")); },
      connect: async () => ({
        getPrimaryService: async (u: number | string) => {
          if (typeof u === "string" && !companion) throw new Error("no such service");
          return { getCharacteristic: async (c: number | string) => {
            if (c === "7c6b0b0e-3b7e-4f4b-9c4c-6c5b5d0e8a21") {
              if (!status) throw new Error("older app");
              return { readValue: async () => new DataView(new TextEncoder().encode(JSON.stringify(status)).buffer) };
            }
            return typeof u === "string" ? control : measurement;
          } };
        },
      }),
    },
  });
  return { device, log, sent, pending, state };
}

async function connect(companion: boolean, status?: object) {
  const strap = fakeStrap(companion, status);
  vi.stubGlobal("navigator", { bluetooth: { requestDevice: async () => strap.device } });
  const mod = await import("@/lib/ble/heartRate");
  await mod.hrConnect("");
  return { ...strap, ...mod };
}

describe("Companion keepalive", () => {
  beforeEach(() => { vi.resetModules(); vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

  it("tells the app the distance for Apple Health: metres with every ping, metres and watts with the end", async () => {
    const s = await connect(true);
    let m: number | null = null;
    s.hrHooks.metres = () => m;
    await vi.advanceTimersByTimeAsync(s.KEEPALIVE_MS);
    m = 123.4;
    await vi.advanceTimersByTimeAsync(s.KEEPALIVE_MS);
    await s.companionCommand("end", false, { m: 5000, w: 90 });
    expect(s.sent).toEqual([{ cmd: "ping" }, { cmd: "ping", m: 123 }, { cmd: "end", m: 5000, w: 90 }]);
    // an end that could not be delivered keeps its totals
    s.device.dispatchEvent(new Event("gattserverdisconnected"));
    await s.companionCommand("end", false, { m: 6000, w: 91 });
    await vi.advanceTimersByTimeAsync(4000);
    expect(s.sent).toContainEqual({ cmd: "end", m: 6000, w: 91 });
  });

  it("pings the companion app often enough that the heart rate never goes stale", async () => {
    const s = await connect(true);
    await vi.advanceTimersByTimeAsync(10_000);
    expect(s.log).toEqual(Array(5).fill("ping"));
    expect(s.KEEPALIVE_MS * 2).toBeLessThan(s.HR_STALE_MS);
  });

  it("connects anew when the phone has a heart rate that does not arrive", async () => {
    const s = await connect(true, { bpm: 131 });
    await vi.advanceTimersByTimeAsync(20_000);
    expect(s.state.disconnects).toBe(1);
    expect(s.hr.connected).toBe(true);
  });

  it("stays connected while the phone has no heart rate either, or is too old to say", async () => {
    for (const status of [{ bpm: 0 }, undefined]) {
      vi.resetModules();
      const s = await connect(true, status);
      await vi.advanceTimersByTimeAsync(60_000);
      expect(s.state.disconnects).toBe(0);
    }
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
