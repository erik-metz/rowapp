"use client";
/** Asked once on the start page (no answer stored yet): sets the technique defaults (Plan 10, experience profile). */
import { useI18n } from "@/lib/i18n/useI18n";
import { EXPERIENCES, type Experience } from "@/lib/technique/settings";

export default function ExperienceAsk({ onPick }: { onPick: (e: Experience) => void }) {
  const { m } = useI18n();
  const T = m.technique.ui;
  return (
    <section className="card st-ask" id="experience-ask" aria-labelledby="experience-ask-title">
      <h2 id="experience-ask-title">{T.askTitle}</h2>
      <div className="st-ask-options">
        {EXPERIENCES.map((e) => <button key={e} type="button" onClick={() => onPick(e)}>{T.experiences[e]}</button>)}
      </div>
      <p className="st-hint">{T.askNote}</p>
    </section>
  );
}
