"use client";
/** Start page in three steps: 1 connect (rower / simulation, heart-rate strap), 2 workout (mode, amount, intensity,
 *  plan preview), 3 options (collapsed groups with a one-line summary), then the last workouts and a sticky Start bar.
 *  Every setting lives in the shared `settings` object (`ruderspiel.settings`); `saveSettings` also syncs it to the
 *  account. */
import { useReducer, useSyncExternalStore } from "react";
import { conn } from "@/lib/ble/conn";
import { i18n, LOCALE_INFO, LOCALES, type Locale } from "@/lib/i18n";
import { useI18n } from "@/lib/i18n/useI18n";
import { saveSettings, settings, type Settings } from "@/lib/training/settings";
import { experienceDefaults } from "@/lib/technique/settings";
import AccountMenu from "../account/AccountMenu";
import AccountNotice from "../account/AccountNotice";
import CoachOptions from "./CoachOptions";
import ConnectStep from "./ConnectStep";
import DisplayOptions from "./DisplayOptions";
import ExperienceAsk from "./ExperienceAsk";
import HistoryTeaser from "./HistoryTeaser";
import PowerOptions from "./PowerOptions";
import StartBar from "./StartBar";
import TechniqueOptions from "./TechniqueOptions";
import WorkoutStep from "./WorkoutStep";
import { Step } from "./ui";

export default function SetupScreen() {
  const { m, locale } = useI18n();
  const [, bump] = useReducer((n: number) => n + 1, 0);
  // re-render on rower connection changes (Start button, force-curve detection in the technique options)
  useSyncExternalStore(conn.subscribe, conn.get, conn.get);

  const update = (patch: Partial<Settings>) => { Object.assign(settings, patch); saveSettings(); bump(); };
  const onLang = (l: Locale) => { settings.lang = l; saveSettings(); i18n.set(l); };

  return (
    <div id="setup">
      <header className="st-header">
        <div>
          <h1>RowApp</h1>
          <p className="sub">{m.app.subtitle}</p>
        </div>
        <div className="st-header-tools">
          <AccountMenu />
          <select id="lang-sel" className="st-select st-lang" aria-label={m.app.language} title={m.app.language}
            value={locale} onChange={(e) => onLang(e.target.value as Locale)}>
            {LOCALES.map((l) => <option key={l} value={l} lang={l}>{LOCALE_INFO[l].native}</option>)}
          </select>
        </div>
      </header>
      <AccountNotice />
      {settings.experience === undefined && <ExperienceAsk onPick={(e) => update({ experience: e, technique: experienceDefaults(e) })} />}

      <ConnectStep n={1} />
      <WorkoutStep n={2} update={update} />
      <Step n={3} title={m.start.steps.options} id="step-options">
        <div className="st-groups">
          <CoachOptions update={update} refresh={bump} />
          {settings.mode !== "test" && <TechniqueOptions update={update} />}
          <DisplayOptions update={update} />
          <PowerOptions update={update} refresh={bump} />
        </div>
      </Step>
      <HistoryTeaser />
      <StartBar />
    </div>
  );
}
