/** Keeps the rower in "your" boat in step with the person on the machine. The machine reports a stroke once its
 *  drive is over (power and force curve are only known then), so the report marks the finish of the stroke; from
 *  there the recovery and the next drive are predicted with the last drive/recovery times, and every new report
 *  pulls the animation back in step – smoothly, without jumps. Pure, so it can be tested. */

/** Bluetooth delay between the end of the drive and the report reaching the page (s). */
export const REPORT_LATENCY = 0.05;
/** How fast a phase error is corrected (per second); ~0.2 s to catch up. */
const PULL = 5;

/** Drive and full cycle in seconds, with sensible fallbacks when the machine only sends the stroke rate. */
export function strokeTiming(drive: number, recovery: number, spm: number): { drive: number; cycle: number } {
  if (drive > 0 && recovery > 0 && drive + recovery > 0.5) return { drive, cycle: drive + recovery };
  const cycle = 60 / Math.max(10, spm || 20);
  return { drive: cycle / 3, cycle };
}

/** Where the stroke should be now (0 = catch, drive fraction = finish), `since` seconds after the last report. */
export function strokePhase(since: number, drive: number, cycle: number): number {
  const p = drive / cycle + (since + REPORT_LATENCY) / cycle;
  return ((p % 1) + 1) % 1;
}

/** Advance the displayed phase by `dt` and pull it towards `target` along the shorter way round. */
export function followPhase(phi: number, target: number, dt: number, cycle: number): number {
  const diff = ((((target - phi) % 1) + 1.5) % 1) - 0.5;
  const next = phi + dt / cycle + diff * Math.min(1, dt * PULL);
  return ((next % 1) + 1) % 1;
}
