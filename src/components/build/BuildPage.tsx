"use client";
/** "Build the sensor": parts list, the magnet ring generator (sizes → 3D preview → STL), assembly and firmware
 *  notes. The ring is computed in the browser with manifold-3d; the sizes live in the URL so a link reproduces it. */
import { useEffect, useMemo, useState } from "react";
import type { ManifoldToplevel } from "manifold-3d";
import { useI18n } from "@/lib/i18n/useI18n";
import { buildHalf, layout, LIMITS, problems, stlName, toStl, WP1000, type RingParams } from "@/lib/hardware/magnetRing";
import { Field, Segmented } from "../setup/ui";
import MeasureCard from "./MeasureCard";
import RingPreview, { type HalfMesh } from "./RingPreview";

const REPO = "https://github.com/erik-metz/rowapp/tree/main";
const ERM = "https://github.com/Abasz/ESPRowingMonitor";

let kernel: Promise<ManifoldToplevel> | null = null;
/** manifold-3d (WebAssembly), loaded once on first use. */
function manifold(): Promise<ManifoldToplevel> {
  return (kernel ??= import("manifold-3d").then(async ({ default: Module }) => {
    const M = await Module();
    M.setup();
    return M;
  }));
}

type Fields = Record<"shaft" | "clearance" | "magnetD" | "magnetT", string>;
const KEYS = ["shaft", "clearance", "magnetD", "magnetT"] as const;

function fromUrl(): RingParams {
  const q = new URLSearchParams(window.location.search);
  const p = { ...WP1000 };
  for (const k of [...KEYS, "count"] as const) {
    const v = Number(q.get(k));
    if (q.has(k) && Number.isFinite(v)) p[k] = v;
  }
  return p;
}
const toFields = (p: RingParams): Fields => ({ shaft: String(p.shaft), clearance: String(p.clearance), magnetD: String(p.magnetD), magnetT: String(p.magnetT) });
/** New GitHub issue with the sizes filled in, for adding a machine to the presets. */
function issueUrl(p: RingParams): string {
  const body = [
    "Machine (brand and model): ",
    `Shaft diameter: ${p.shaft} mm (measured on the flywheel side, behind the freewheel)`,
    `Magnets: ${p.count} × ${p.magnetD} × ${p.magnetT} mm`,
    `Bore clearance: ${p.clearance} mm`,
    `Generator: ${window.location.href}`,
    "Printed and fitted: yes / no",
  ].join("\n");
  const q = new URLSearchParams({ title: "Magnet ring preset: <machine>", body });
  return `${REPO.replace("/tree/main", "")}/issues/new?${q}`;
}
const num = (s: string) => Number(s.replace(",", "."));
const mm = (x: number, d = 1) => (Math.round(x * 10 ** d) / 10 ** d).toLocaleString(undefined, { maximumFractionDigits: d });

export default function BuildPage() {
  const { m } = useI18n();
  const B = m.build;
  const [fields, setFields] = useState<Fields>(() => toFields(fromUrl()));
  const [count, setCount] = useState(() => fromUrl().count);
  const [M, setM] = useState<ManifoldToplevel | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => { manifold().then(setM, () => setFailed(true)); }, []);

  const params: RingParams = { shaft: num(fields.shaft), clearance: num(fields.clearance), magnetD: num(fields.magnetD), magnetT: num(fields.magnetT), count };
  const key = JSON.stringify(params);
  const probs = useMemo(() => problems(JSON.parse(key)), [key]);
  const ok = probs.length === 0;
  const l = useMemo(() => (ok ? layout(JSON.parse(key)) : null), [key, ok]);

  // keep the sizes in the URL (shareable)
  useEffect(() => {
    if (!ok) return;
    const q = new URLSearchParams(Object.entries(JSON.parse(key)).map(([k, v]) => [k, String(v)]));
    window.history.replaceState(null, "", `${window.location.pathname}?${q}`);
  }, [key, ok]);

  const half = useMemo<HalfMesh | null>(() => {
    if (!M || !l) return null;
    const solid = buildHalf(M, l.params, l);
    const mesh = solid.getMesh();
    const np = mesh.numProp, n = mesh.vertProperties.length / np;
    const pos = new Float32Array(3 * n);
    for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) pos[3 * i + c] = mesh.vertProperties[np * i + c];
    solid.delete();
    return { pos, idx: new Uint32Array(mesh.triVerts) };
  }, [M, l]);

  const download = () => {
    if (!M || !l) return;
    const solid = buildHalf(M, l.params, l);
    const blob = new Blob([toStl(solid, `RowApp magnet ring ${stlName(l.params)}`)], { type: "model/stl" });
    solid.delete();
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = stlName(l.params);
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };

  const set = (k: keyof Fields) => (e: React.ChangeEvent<HTMLInputElement>) => setFields({ ...fields, [k]: e.target.value });
  const input = (k: keyof Fields, step: number) => {
    const [lo, hi] = LIMITS[k];
    return (
      <input id={`bd-${k}`} className="num" type="number" inputMode="decimal" min={lo} max={hi} step={step}
        value={fields[k]} onChange={set(k)} aria-invalid={!Number.isFinite(num(fields[k])) || num(fields[k]) < lo || num(fields[k]) > hi} />
    );
  };
  const preset = () => { setFields(toFields(WP1000)); setCount(WP1000.count); };
  const isPreset = key === JSON.stringify(WP1000);
  const grubLen = l?.grubLen ?? 10;

  return (
    <div className="bd" id="build-page">
      <h1>{B.title}</h1>
      <p className="muted bd-intro">{B.intro}</p>
      <MeasureCard />

      <div className="card">
        <h2>{B.ring}</h2>
        <p className="bd-lead">{B.ringIntro}</p>
        <div className="bd-gen">
          <div className="bd-form">
            <div className="row bd-presets">
              <span className="muted">{B.preset}</span>
              <button type="button" className={"chip" + (isPreset ? " on" : "")} onClick={preset}>Christopeit WP1000</button>
            </div>
            <Field label={`${B.shaft} (mm)`} htmlFor="bd-shaft">{input("shaft", 0.1)}</Field>
            <Field label={`${B.magnetD} (mm)`} htmlFor="bd-magnetD">{input("magnetD", 0.1)}</Field>
            <Field label={`${B.magnetT} (mm)`} htmlFor="bd-magnetT">{input("magnetT", 0.1)}</Field>
            <Field label={B.count} hint={B.countHint}>
              <Segmented label={B.count} value={count} onChange={setCount} options={LIMITS.count.map((n) => ({ value: n, label: String(n) }))} />
            </Field>
            <Field label={`${B.clearance} (mm)`} htmlFor="bd-clearance" hint={B.clearanceHint}>{input("clearance", 0.05)}</Field>
          </div>

          <div className="bd-out">
            {failed ? <p className="bd-msg" data-tone="off">{B.failed}</p>
              : !ok ? <p className="bd-msg" data-tone="off">{B.range}</p>
              : half && l ? <RingPreview half={half} layout={l} label={B.ring} />
              : <div className="bd-view bd-loading muted">{B.loading}</div>}
            {ok && l && (
              <>
                <p className="muted bd-hint">{B.view}</p>
                <dl className="bd-dims">
                  <div><dt>{B.outer}</dt><dd>{mm(2 * l.outer)} mm</dd></div>
                  <div><dt>{B.height}</dt><dd>{mm(l.height)} mm</dd></div>
                  <div><dt>{B.magnetRadius}</dt><dd>{mm(l.magnetR)} mm</dd></div>
                  <div><dt>{B.magnetHeight}</dt><dd>{mm(l.magnetZ)} mm</dd></div>
                </dl>
                {l.grown && <p className="bd-msg" data-tone="warn">{B.grown}</p>}
                <button type="button" id="bd-download" className="primary bd-dl" disabled={!half} onClick={download}>{B.download}</button>
                <p className="bd-twice">{B.printTwice}</p>
                <p className="bd-add"><a href={issueUrl(l.params)} target="_blank" rel="noreferrer">{B.addMachine} ↗</a><br /><span className="muted">{B.addMachineHint}</span></p>
              </>
            )}
          </div>
        </div>
      </div>

      <div className="card">
        <h2>{B.parts}</h2>
        <ul className="bd-list">
          {B.partList(count, mm(params.magnetD), mm(params.magnetT), grubLen).map((p) => <li key={p}>{p}</li>)}
        </ul>
      </div>

      <div className="card">
        <h2>{B.assembly}</h2>
        <ol className="bd-list">{B.assemblySteps.map((s) => <li key={s}>{s}</li>)}</ol>
      </div>

      <div className="card">
        <h2>{B.sensor}</h2>
        <ol className="bd-list">{B.sensorSteps(count).map((s) => <li key={s}>{s}</li>)}</ol>
        <p className="bd-links">
          <a href={ERM} target="_blank" rel="noreferrer">ESP Rowing Monitor ↗</a>
          <a href={`${REPO}/firmware`} target="_blank" rel="noreferrer">{B.firmwareFiles} ↗</a>
          <a href={`${REPO}/hardware/magnet-ring`} target="_blank" rel="noreferrer">{B.cadFiles} ↗</a>
        </p>
      </div>
    </div>
  );
}
