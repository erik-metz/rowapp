import "server-only";
import { createHash } from "node:crypto";
import { isLocale, type Locale } from "@/lib/i18n/locales";
import type { ServerVoice, VoiceTrait } from "@/lib/audio/voices";
import { db } from "./db";

export interface AzureVoice {
  lang: Locale;
  /** first name shown in the picker; the client adds gender/trait in the UI language */
  name: string;
  gender: "male" | "female";
  trait?: VoiceTrait;
  /** drill-instructor variant: lower pitch, louder, faster */
  drill?: boolean;
  /** Azure neural voice */
  voice: string;
  pitch: string;
  volume: string;
  /** extra speaking rate in % */
  boost: number;
}

const v = (lang: Locale, name: string, gender: AzureVoice["gender"], voice: string, trait?: VoiceTrait): AzureVoice =>
  ({ lang, name, gender, voice, trait, pitch: "+0Hz", volume: "+0%", boost: 0 });
const drill = (lang: Locale, name: string, voice: string, trait: VoiceTrait, pitch: string, boost: number): AzureVoice =>
  ({ lang, name, gender: "male", voice, trait, drill: true, pitch, volume: "+30%", boost });

/** Online voices (Microsoft neural) per language; the first non-drill voice of a language is its default.
 *  The German ids are the same as in the prototype (prototype/server.py), so stored settings stay valid. */
export const AZURE_VOICES: Record<string, AzureVoice> = {
  "edge:florian": v("de", "Florian", "male", "de-DE-FlorianMultilingualNeural", "natural"),
  "edge:seraphina": v("de", "Seraphina", "female", "de-DE-SeraphinaMultilingualNeural", "natural"),
  "edge:conrad": v("de", "Conrad", "male", "de-DE-ConradNeural", "clear"),
  "edge:katja": v("de", "Katja", "female", "de-DE-KatjaNeural", "clear"),
  "edge:killian": v("de", "Killian", "male", "de-DE-KillianNeural", "young"),
  "edge:amala": v("de", "Amala", "female", "de-DE-AmalaNeural", "young"),
  "edge:drill": drill("de", "Conrad", "de-DE-ConradNeural", "deep", "-12Hz", 12),
  "edge:drill2": drill("de", "Killian", "de-DE-KillianNeural", "brisk", "-6Hz", 15),

  "en:andrew": v("en", "Andrew", "male", "en-US-AndrewMultilingualNeural", "natural"),
  "en:ava": v("en", "Ava", "female", "en-US-AvaMultilingualNeural", "natural"),
  "en:ryan": v("en", "Ryan", "male", "en-GB-RyanNeural", "clear"),
  "en:sonia": v("en", "Sonia", "female", "en-GB-SoniaNeural", "clear"),
  "en:drill": drill("en", "Davis", "en-US-DavisNeural", "deep", "-10Hz", 12),

  "es:tristan": v("es", "Tristan", "male", "es-ES-TristanMultilingualNeural", "natural"),
  "es:arabella": v("es", "Arabella", "female", "es-ES-ArabellaMultilingualNeural", "natural"),
  "es:alvaro": v("es", "Alvaro", "male", "es-ES-AlvaroNeural", "clear"),
  "es:elvira": v("es", "Elvira", "female", "es-ES-ElviraNeural", "clear"),
  "es:drill": drill("es", "Alvaro", "es-ES-AlvaroNeural", "deep", "-10Hz", 12),

  "fr:remy": v("fr", "Remy", "male", "fr-FR-RemyMultilingualNeural", "natural"),
  "fr:vivienne": v("fr", "Vivienne", "female", "fr-FR-VivienneMultilingualNeural", "natural"),
  "fr:henri": v("fr", "Henri", "male", "fr-FR-HenriNeural", "clear"),
  "fr:denise": v("fr", "Denise", "female", "fr-FR-DeniseNeural", "clear"),
  "fr:drill": drill("fr", "Henri", "fr-FR-HenriNeural", "deep", "-10Hz", 12),

  "it:giuseppe": v("it", "Giuseppe", "male", "it-IT-GiuseppeMultilingualNeural", "natural"),
  "it:isabella": v("it", "Isabella", "female", "it-IT-IsabellaNeural", "natural"),
  "it:diego": v("it", "Diego", "male", "it-IT-DiegoNeural", "clear"),
  "it:elsa": v("it", "Elsa", "female", "it-IT-ElsaNeural", "clear"),
  "it:drill": drill("it", "Diego", "it-IT-DiegoNeural", "deep", "-10Hz", 12),

  "pt:antonio": v("pt", "Antonio", "male", "pt-BR-AntonioNeural", "clear"),
  "pt:thalita": v("pt", "Thalita", "female", "pt-BR-ThalitaMultilingualNeural", "natural"),
  "pt:francisca": v("pt", "Francisca", "female", "pt-BR-FranciscaNeural", "clear"),
  "pt:drill": drill("pt", "Antonio", "pt-BR-AntonioNeural", "deep", "-10Hz", 12),

  "nl:maarten": v("nl", "Maarten", "male", "nl-NL-MaartenNeural", "clear"),
  "nl:fenna": v("nl", "Fenna", "female", "nl-NL-FennaNeural", "clear"),
  "nl:colette": v("nl", "Colette", "female", "nl-NL-ColetteNeural", "calm"),
  "nl:drill": drill("nl", "Maarten", "nl-NL-MaartenNeural", "deep", "-10Hz", 12),

  "pl:marek": v("pl", "Marek", "male", "pl-PL-MarekNeural", "clear"),
  "pl:zofia": v("pl", "Zofia", "female", "pl-PL-ZofiaNeural", "clear"),
  "pl:agnieszka": v("pl", "Agnieszka", "female", "pl-PL-AgnieszkaNeural", "calm"),
  "pl:drill": drill("pl", "Marek", "pl-PL-MarekNeural", "deep", "-10Hz", 12),

  "zh-Hans:yunxi": v("zh-Hans", "云希", "male", "zh-CN-YunxiNeural", "natural"),
  "zh-Hans:xiaoxiao": v("zh-Hans", "晓晓", "female", "zh-CN-XiaoxiaoNeural", "natural"),
  "zh-Hans:yunyang": v("zh-Hans", "云扬", "male", "zh-CN-YunyangNeural", "clear"),
  "zh-Hans:drill": drill("zh-Hans", "云健", "zh-CN-YunjianNeural", "deep", "-6Hz", 10),

  "ja:keita": v("ja", "ケイタ", "male", "ja-JP-KeitaNeural", "natural"),
  "ja:nanami": v("ja", "ナナミ", "female", "ja-JP-NanamiNeural", "natural"),
  "ja:aoi": v("ja", "アオイ", "female", "ja-JP-AoiNeural", "young"),
  "ja:drill": drill("ja", "ダイチ", "ja-JP-DaichiNeural", "deep", "-10Hz", 12),
};

/** Language of the Azure voice name, e.g. `en-GB` for `en-GB-RyanNeural` (for SSML `xml:lang`). */
export const voiceLocale = (voice: string) => voice.split("-").slice(0, 2).join("-");

export const azureConfigured = () => !!(process.env.AZURE_SPEECH_KEY && process.env.AZURE_SPEECH_REGION);
const localUrl = () => process.env.TTS_LOCAL_URL?.replace(/\/$/, "") || null;

/** Parse the `lang` query parameter: a supported locale, or null for "all languages". */
export const parseLang = (x: string | null): Locale | null => (isLocale(x) ? x : null);

/** Available server voices for a language (null = all): Azure (if a key is set), otherwise the local Python
 *  server – which only speaks German –, otherwise none (→ browser voice). */
export async function listVoices(lang: Locale | null): Promise<ServerVoice[]> {
  if (azureConfigured()) {
    return Object.entries(AZURE_VOICES)
      .filter(([, x]) => !lang || x.lang === lang)
      .map(([id, x]) => ({ id, name: x.name, group: "online", lang: x.lang, gender: x.gender, trait: x.trait, drill: x.drill }));
  }
  const local = localUrl();
  if (local && (!lang || lang === "de")) {
    try {
      const r = await fetch(`${local}/tts/voices`, { cache: "no-store", signal: AbortSignal.timeout(3000) });
      if (r.ok) {
        // the prototype server groups as "online"/"lokal"
        const list = (await r.json()) as { id: string; name: string; group?: string }[];
        return list.map((x) => ({ id: x.id, name: x.name, group: x.group === "online" ? "online" : "local", lang: "de" }));
      }
    } catch { /* local server not running */ }
  }
  return [];
}

/** Speaking rate in percent as in the prototype: (rate − 1) · 100 + the voice's boost. */
export const ratePercent = (id: string, rate: number) => Math.round((rate - 1) * 100) + (AZURE_VOICES[id]?.boost ?? 0);
/** Cache key: voice id (unique across languages), rate and text. */
export const clipHash = (id: string, pct: number, text: string) => createHash("sha1").update(`${id}|${pct}|${text}`).digest("hex");

const xml = (s: string) => s.replace(/[<>&'"]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", "'": "&apos;", '"': "&quot;" })[c]!);

export function ssml(id: string, pct: number, text: string) {
  const { voice, pitch, volume } = AZURE_VOICES[id];
  const sign = (n: number) => (n >= 0 ? `+${n}%` : `${n}%`);
  return `<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="${voiceLocale(voice)}"><voice name="${voice}">` +
    `<prosody rate="${sign(pct)}" pitch="${pitch}" volume="${volume}">${xml(text)}</prosody></voice></speak>`;
}

async function synthAzure(id: string, pct: number, text: string): Promise<Uint8Array> {
  const region = process.env.AZURE_SPEECH_REGION!;
  const r = await fetch(`https://${region}.tts.speech.microsoft.com/cognitiveservices/v1`, {
    method: "POST",
    headers: {
      "Ocp-Apim-Subscription-Key": process.env.AZURE_SPEECH_KEY!,
      "Content-Type": "application/ssml+xml",
      "X-Microsoft-OutputFormat": "audio-24khz-48kbitrate-mono-mp3",
      "User-Agent": "rowapp",
    },
    body: ssml(id, pct, text),
    signal: AbortSignal.timeout(8000),
  });
  if (!r.ok) throw new Error(`Azure ${r.status}`);
  const data = new Uint8Array(await r.arrayBuffer());
  if (!data.length) throw new Error("empty response");
  return data;
}

/** Small in-process cache (like the LRU cache in the prototype) in front of the database. */
const mem = new Map<string, { data: Uint8Array; mime: string }>();
function remember(key: string, val: { data: Uint8Array; mime: string }) {
  mem.delete(key); mem.set(key, val);
  while (mem.size > 400) mem.delete(mem.keys().next().value!);
}

export type Synth = { data: Uint8Array; mime: string; cacheable: boolean } | { error: number; message: string };

/** Synthesize `text` with voice `id`. `lang` (optional) must match the voice's language, otherwise 400. */
export async function synthesize(id: string, text: string, rate: number, lang: Locale | null = null): Promise<Synth> {
  if (azureConfigured() && id in AZURE_VOICES) {
    if (lang && AZURE_VOICES[id].lang !== lang) return { error: 400, message: "voice does not match language" };
    const pct = ratePercent(id, rate);
    const key = clipHash(id, pct, text);
    const hit = mem.get(key);
    if (hit) return { ...hit, cacheable: true };
    const prisma = db();
    try {
      const row = await prisma?.ttsClip.findUnique({ where: { hash: key } });
      if (row) { const val = { data: new Uint8Array(row.data), mime: row.mime }; remember(key, val); return { ...val, cacheable: true }; }
    } catch (e) { console.warn("TTS cache not readable", e); }
    try {
      const data = await synthAzure(id, pct, text);
      const val = { data, mime: "audio/mpeg" };
      remember(key, val);
      prisma?.ttsClip.create({ data: { hash: key, voice: id, text, mime: val.mime, data: Buffer.from(data) } })
        .catch(() => { /* already stored or database not reachable */ });
      return { ...val, cacheable: true };
    } catch (e) {
      return { error: 502, message: String((e as Error).message) };
    }
  }
  const local = localUrl();
  if (local) {
    if (lang && lang !== "de") return { error: 400, message: "local voices are German only" };
    try {
      const r = await fetch(`${local}/tts?v=${encodeURIComponent(id)}&rate=${rate}&text=${encodeURIComponent(text)}`, { signal: AbortSignal.timeout(10000) });
      if (!r.ok) return { error: r.status, message: await r.text() };
      const mime = r.headers.get("content-type") || "audio/wav";
      return { data: new Uint8Array(await r.arrayBuffer()), mime, cacheable: (r.headers.get("cache-control") || "").includes("max-age") };
    } catch {
      return { error: 503, message: "local speech server not reachable" };
    }
  }
  // no server voice → the browser uses its own voice
  return { error: 404, message: "unknown voice" };
}

export { localUrl };
