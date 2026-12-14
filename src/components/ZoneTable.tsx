import { ZONES, zoneWattText } from "@/lib/training/zones";
import type { StoredTest } from "@/lib/training/history";

/** Trainingsbereiche aus der Maximalleistung (MAP). */
export function ZoneTable({ map }: { map: number }) {
  return (
    <table>
      <tbody>
        <tr><th>Bereich</th><th>Watt</th><th>Wofür</th></tr>
        {ZONES.map((z) => (
          <tr key={z[0]}><td><b>{z[0]}</b> {z[1]}</td><td>{zoneWattText(map, z)}</td><td>{z[4]}</td></tr>
        ))}
      </tbody>
    </table>
  );
}

/** Fitness-Verlauf: die letzten Stufentests. */
export function TestTrend({ tests }: { tests: StoredTest[] }) {
  if (!tests.length) return null;
  return (
    <table>
      <tbody>
        <tr><th>Test</th><th>Maximalleistung</th><th>Schwelle (geschätzt)</th><th>Veränderung</th></tr>
        {tests.slice(0, 6).map((x, i) => {
          const prev = tests[i + 1];
          const d = prev ? x.map - prev.map : null;
          return (
            <tr key={x.date + i}>
              <td>{new Date(x.date).toLocaleDateString("de-DE")}</td><td><b>{x.map} W</b></td><td>{x.ftp} W</td>
              <td>{d == null ? "" : (d >= 0 ? "+" : "") + d + " W"}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
