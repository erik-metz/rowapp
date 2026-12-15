"use client";
/** Building blocks of the start page: numbered sections, segmented controls, switches, info toggles and the
 *  collapsible option groups. Every control is at least 44 px tall (touch targets). */
import { useId, useState, type ReactNode } from "react";
import { useI18n } from "@/lib/i18n/useI18n";

/** A numbered step ("1 Connect"). */
export function Step({ n, title, children, id }: { n: number; title: string; children: ReactNode; id?: string }) {
  return (
    <section className="st-step" id={id} aria-labelledby={`${id ?? n}-title`}>
      <h2 className="st-step-title" id={`${id ?? n}-title`}><span className="st-step-n" aria-hidden>{n}</span>{title}</h2>
      {children}
    </section>
  );
}

/** One choice out of a few, as a row of equal buttons. */
export function Segmented<T extends string | number>({ value, options, onChange, label, id, wrap }: {
  value: T; options: readonly { value: T; label: ReactNode; title?: string }[]; onChange: (v: T) => void;
  label: string; id?: string; wrap?: boolean;
}) {
  return (
    <div className={"st-seg" + (wrap ? " wrap" : "")} role="radiogroup" aria-label={label} id={id}>
      {options.map((o) => (
        <button key={String(o.value)} type="button" role="radio" aria-checked={o.value === value} title={o.title}
          className={o.value === value ? "on" : undefined} onClick={() => onChange(o.value)}>{o.label}</button>
      ))}
    </div>
  );
}

/** An on/off setting as a switch with its label (the whole row is clickable). */
export function Toggle({ id, checked, onChange, children, hint }: {
  id: string; checked: boolean; onChange: (on: boolean) => void; children: ReactNode; hint?: ReactNode;
}) {
  return (
    <label className="st-toggle" htmlFor={id}>
      <input id={id} type="checkbox" role="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span className="st-switch" aria-hidden />
      <span className="st-toggle-text">{children}{hint && <small>{hint}</small>}</span>
    </label>
  );
}

/** A labelled field: label on top, control below. */
export function Field({ label, htmlFor, children, hint, info }: {
  label: string; htmlFor?: string; children: ReactNode; hint?: ReactNode; info?: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const hid = useId();
  return (
    <div className="st-field">
      <div className="st-field-head">
        {htmlFor ? <label htmlFor={htmlFor}>{label}</label> : <span>{label}</span>}
        {info && <InfoButton open={open} onToggle={() => setOpen(!open)} controls={hid} />}
      </div>
      {children}
      {hint && <p className="st-hint">{hint}</p>}
      {info && open && <p className="st-hint st-info" id={hid}>{info}</p>}
    </div>
  );
}

/** Small round "i" button that shows or hides an explanation. */
export function InfoButton({ open, onToggle, controls }: { open: boolean; onToggle: () => void; controls: string }) {
  const { m } = useI18n();
  return (
    <button type="button" className={"st-info-btn" + (open ? " on" : "")} aria-expanded={open} aria-controls={controls}
      aria-label={m.start.info} title={m.start.info} onClick={onToggle}>i</button>
  );
}

/** Explanation hidden behind an info button, shown under `children` (the heading row). */
export function WithInfo({ head, info }: { head: ReactNode; info: ReactNode }) {
  const [open, setOpen] = useState(false);
  const hid = useId();
  return (
    <>
      <div className="st-with-info">{head}<InfoButton open={open} onToggle={() => setOpen(!open)} controls={hid} /></div>
      {open && <p className="st-hint st-info" id={hid}>{info}</p>}
    </>
  );
}

/** A collapsible group of options with a one-line summary of the current choice. Collapsed by default;
 *  the content stays mounted, so effects inside it (voice loading) run while it is closed. */
export function OptionGroup({ id, icon, title, summary, children }: {
  id: string; icon: ReactNode; title: string; summary: ReactNode; children: ReactNode;
}) {
  return (
    <details className="st-group" id={id}>
      <summary>
        <span className="st-group-icon" aria-hidden>{icon}</span>
        <span className="st-group-head"><b>{title}</b><span className="st-group-sum">{summary}</span></span>
        <span className="st-chev" aria-hidden />
      </summary>
      <div className="st-group-body">{children}</div>
    </details>
  );
}

/** Commit a number field on blur or Enter. */
export const onEnter = (f: (v: string) => void) => (e: React.KeyboardEvent<HTMLInputElement>) => {
  if (e.key === "Enter") f(e.currentTarget.value);
};
