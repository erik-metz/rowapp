import { ZONES, zoneWattText } from "@/lib/training/zones";
import type { StoredTest } from "@/lib/training/history";
import { useI18n } from "@/lib/i18n/useI18n";

/** Training zones from the maximum power (MAP). */
export function ZoneTable({ map }: { map: number }) {
  const { m } = useI18n();
  return (
    <table>
      <tbody>
        <tr><th>{m.zones.zone}</th><th>{m.zones.watts}</th><th>{m.zones.purpose}</th></tr>
        {ZONES.map((z, i) => (
          <tr key={z[0]}><td><b>{z[0]}</b> {m.zones.list[i].name}</td><td>{zoneWattText(map, z, m)}</td><td>{m.zones.list[i].use}</td></tr>
        ))}
      </tbody>
    </table>
  );
}

/** Fitness trend: the most recent step tests. */
export function TestTrend({ tests }: { tests: StoredTest[] }) {
  const { m, fmt } = useI18n();
  if (!tests.length) return null;
  return (
    <table>
      <tbody>
        <tr><th>{m.tests.test}</th><th>{m.tests.map}</th><th>{m.tests.ftp}</th><th>{m.tests.change}</th></tr>
        {tests.slice(0, 6).map((x, i) => {
          const prev = tests[i + 1];
          const d = prev ? x.map - prev.map : null;
          return (
            <tr key={x.date + i}>
              <td>{fmt.date(x.date)}</td><td><b>{x.map} W</b></td><td>{x.ftp} W</td>
              <td>{d == null ? "" : (d >= 0 ? "+" : "") + d + " W"}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
