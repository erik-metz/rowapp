"use client";
/** Options › Coach and voice: coach style, voice announcements, voice and speed with a sample, coach boat level
 *  and the race against the personal best. Loads the voices of the active language once per page view. */
import { useEffect, useState } from "react";
import { browserVoices, chooseVoice, preferredVoice, voiceGroups, type ServerVoice, type VoiceGroup } from "@/lib/audio/voices";
import { AUDIO_BLOCKED, type VoiceState } from "@/lib/audio/voice";
import { COACH_STYLES, phrasesFor, type CoachStyle } from "@/lib/coach/phrases";
import { i18n, type I18nState, type Locale } from "@/lib/i18n";
import { useI18n } from "@/lib/i18n/useI18n";
import { opponentLevel, saveSettings, settings, type Settings } from "@/lib/training/settings";
import { AGGRESSIVENESS, type Aggressiveness } from "@/lib/training/opponent";
import { voice } from "@/lib/session";
import { IconCoach } from "./icons";
import { Field, OptionGroup, Segmented, Toggle } from "./ui";

/** Server voices are loaded once per page view and language (like the prototype, per language). */
const serverVoices = new Map<Locale, ServerVoice[]>();

function computeVoices(t: I18nState): { groups: VoiceGroup[]; value: string } {
  const server = serverVoices.get(t.locale);
  const groups = voiceGroups(server ?? [], browserVoices(t.locale), t.m);
  const values = groups.flatMap((g) => g.options.map((o) => o.value));
  const { value, changed } = chooseVoice(values, !!server, settings, t.locale, server);
  if (changed) { voice.uri = settings.voiceURI; saveSettings(); }
  return { groups, value: value ?? values[0] ?? "" };
}

const voiceTest = () => {
  const was = voice.on; voice.on = true; voice.say(phrasesFor(i18n.get().m.coach, settings.coachStyle).test()); voice.on = was;
};

const RATES = [0.85, 1, 1.15] as const;

export default function CoachOptions({ update, refresh }: { update: (patch: Partial<Settings>) => void; refresh: () => void }) {
  const t = useI18n();
  const { m, locale } = t;
  const S = m.start;
  const [voices, setVoices] = useState(() => computeVoices(t));
  const [voiceInfo, setVoiceInfo] = useState<{ st: VoiceState | null; detail?: string }>({ st: null });

  // voice list for the active language: load its server voices once, follow browser voice changes
  useEffect(() => {
    let alive = true;
    const refill = () => { if (alive) setVoices(computeVoices(i18n.get())); };
    refill();
    if (!serverVoices.has(locale)) {
      fetch(`/api/tts/voices?lang=${encodeURIComponent(locale)}`, { cache: "no-store" })
        .then((r) => r.json())
        .then((v: ServerVoice[]) => { serverVoices.set(locale, Array.isArray(v) ? v : []); })
        .catch(() => { serverVoices.set(locale, []); })
        .finally(refill);
    }
    if ("speechSynthesis" in window) speechSynthesis.addEventListener("voiceschanged", refill);
    return () => {
      alive = false;
      if ("speechSynthesis" in window) speechSynthesis.removeEventListener("voiceschanged", refill);
    };
  }, [locale]);

  useEffect(() => {
    let alive = true;
    voice.onState = (st, detail) => { if (alive) setVoiceInfo({ st, detail }); };
    return () => { alive = false; };
  }, []);

  const allValues = voices.groups.flatMap((g) => g.options.map((o) => o.value));
  const voiceName = voices.groups.flatMap((g) => g.options).find((o) => o.value === voices.value)?.label;

  const onCoach = (c: CoachStyle) => {
    settings.coachStyle = c;
    const want = preferredVoice(allValues, c, serverVoices.get(locale));
    if (want) { settings.voiceURI = want; voice.uri = want; setVoices((v) => ({ ...v, value: want })); }
    saveSettings(); refresh(); voiceTest();
  };
  const onVoice = (uri: string) => {
    settings.voiceURI = uri; settings.voiceChosen = true; settings.voiceByLang = { ...settings.voiceByLang, [locale]: uri };
    voice.uri = uri; saveSettings();
    setVoices((v) => ({ ...v, value: uri })); voiceTest();
  };
  const onRate = (r: number) => { settings.rate = r; voice.rate = r; saveSettings(); refresh(); voiceTest(); };

  const voiceStatus = voiceInfo.st === "error"
    ? (voiceInfo.detail?.includes(AUDIO_BLOCKED) ? m.setup.audioBlocked : m.setup.voiceError(voiceInfo.detail ?? ""))
    : voiceInfo.st === "playing" ? m.setup.playing : "";
  const level = opponentLevel(settings);
  const summary = [m.coachStyles[settings.coachStyle], settings.voice ? voiceName : S.voiceOff, `${S.coachBoat}: ${m.opponent.levels[level]}`]
    .filter(Boolean).join(" · ");

  return (
    <OptionGroup id="opt-coach" icon={<IconCoach />} title={S.groups.coach} summary={summary}>
      <Field label={S.labels.coach}>
        <Segmented id="coach-style" label={S.labels.coach} value={settings.coachStyle}
          options={COACH_STYLES.map((c) => ({ value: c, label: m.coachStyles[c] }))} onChange={onCoach} />
      </Field>
      <Toggle id="opt-voice" checked={settings.voice} onChange={(on) => update({ voice: on })}>{m.setup.voice}</Toggle>
      <div className="st-grid2">
        <Field label={S.labels.voice} htmlFor="voice-sel">
          <select id="voice-sel" className="st-select" value={voices.value} onChange={(e) => onVoice(e.target.value)}>
            {voices.groups.map((g) =>
              g.label ? (
                <optgroup key={g.label} label={g.label}>
                  {g.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                </optgroup>
              ) : (
                g.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)
              ),
            )}
          </select>
        </Field>
        <Field label={S.labels.speed}>
          <Segmented id="voice-rate" label={S.labels.speed} value={RATES.find((r) => r === settings.rate) ?? 1}
            options={[{ value: 0.85, label: m.setup.rates.calm }, { value: 1, label: m.setup.rates.normal }, { value: 1.15, label: m.setup.rates.brisk }]}
            onChange={onRate} />
        </Field>
      </div>
      <div className="st-inline">
        <button id="voice-test" type="button" onClick={voiceTest}>{voiceInfo.st === "loading" ? m.setup.loading : m.setup.sample}</button>
        <span id="voice-status" className="muted" role="status">{voiceStatus}</span>
      </div>
      <Field label={S.coachBoat} hint={m.opponent.title}>
        <Segmented id="opponent-sel" label={S.coachBoat} value={level} wrap
          options={AGGRESSIVENESS.map((a) => ({ value: a, label: m.opponent.levels[a] }))}
          onChange={(a: Aggressiveness) => update({ opponent: a })} />
      </Field>
      <Toggle id="opt-best" checked={settings.best} onChange={(on) => update({ best: on })}>{m.setup.best}</Toggle>
    </OptionGroup>
  );
}
