import "server-only";
import { createHash } from "node:crypto";
import { db } from "./db";

/** Online-Stimmen (Microsoft Neural): id → Anzeigename, Stimme, Tonhöhe, Lautstärke, Tempo-Zuschlag in %.
 *  Gleiche IDs wie im Prototyp (prototype/server.py), damit gespeicherte Einstellungen gültig bleiben. */
export const AZURE_VOICES: Record<string, [string, string, string, string, number]> = {
  "edge:florian": ["Florian (männlich, sehr natürlich)", "de-DE-FlorianMultilingualNeural", "+0Hz", "+0%", 0],
  "edge:seraphina": ["Seraphina (weiblich, sehr natürlich)", "de-DE-SeraphinaMultilingualNeural", "+0Hz", "+0%", 0],
  "edge:conrad": ["Conrad (männlich, klar)", "de-DE-ConradNeural", "+0Hz", "+0%", 0],
  "edge:katja": ["Katja (weiblich, klar)", "de-DE-KatjaNeural", "+0Hz", "+0%", 0],
  "edge:killian": ["Killian (männlich, jung)", "de-DE-KillianNeural", "+0Hz", "+0%", 0],
  "edge:amala": ["Amala (weiblich, jung)", "de-DE-AmalaNeural", "+0Hz", "+0%", 0],
  "edge:drill": ["Drill-Instructor (Conrad, tief & laut)", "de-DE-ConradNeural", "-12Hz", "+30%", 12],
  "edge:drill2": ["Drill-Instructor (Killian, zackig)", "de-DE-KillianNeural", "-6Hz", "+30%", 15],
};

export interface VoiceInfo { id: string; name: string; group: "online" | "lokal" }

export const azureConfigured = () => !!(process.env.AZURE_SPEECH_KEY && process.env.AZURE_SPEECH_REGION);
const localUrl = () => process.env.TTS_LOCAL_URL?.replace(/\/$/, "") || null;

/** Verfügbare Server-Stimmen: Azure (falls Schlüssel), sonst die des lokalen Python-Servers, sonst keine (→ Browser-Stimme). */
export async function listVoices(): Promise<VoiceInfo[]> {
  if (azureConfigured()) return Object.entries(AZURE_VOICES).map(([id, [name]]) => ({ id, name, group: "online" }));
  const local = localUrl();
  if (local) {
    try {
      const r = await fetch(`${local}/tts/voices`, { cache: "no-store", signal: AbortSignal.timeout(3000) });
      if (r.ok) return (await r.json()) as VoiceInfo[];
    } catch { /* lokaler Server läuft nicht */ }
  }
  return [];
}

/** Tempo in Prozent wie im Prototyp: (rate − 1) · 100 + Zuschlag der Stimme. */
export const ratePercent = (id: string, rate: number) => Math.round((rate - 1) * 100) + (AZURE_VOICES[id]?.[4] ?? 0);
export const clipHash = (id: string, pct: number, text: string) => createHash("sha1").update(`${id}|${pct}|${text}`).digest("hex");

const xml = (s: string) => s.replace(/[<>&'"]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", "'": "&apos;", '"': "&quot;" })[c]!);

export function ssml(id: string, pct: number, text: string) {
  const [, voice, pitch, volume] = AZURE_VOICES[id];
  const sign = (n: number) => (n >= 0 ? `+${n}%` : `${n}%`);
  return `<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="de-DE"><voice name="${voice}">` +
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
  if (!data.length) throw new Error("leere Antwort");
  return data;
}

/** Kleiner Speicher im Prozess (wie der LRU-Cache im Prototyp) vor der Datenbank. */
const mem = new Map<string, { data: Uint8Array; mime: string }>();
function remember(key: string, v: { data: Uint8Array; mime: string }) {
  mem.delete(key); mem.set(key, v);
  while (mem.size > 400) mem.delete(mem.keys().next().value!);
}

export type Synth = { data: Uint8Array; mime: string; cacheable: boolean } | { error: number; message: string };

export async function synthesize(id: string, text: string, rate: number): Promise<Synth> {
  if (azureConfigured() && id in AZURE_VOICES) {
    const pct = ratePercent(id, rate);
    const key = clipHash(id, pct, text);
    const hit = mem.get(key);
    if (hit) return { ...hit, cacheable: true };
    const prisma = db();
    try {
      const row = await prisma?.ttsClip.findUnique({ where: { hash: key } });
      if (row) { const v = { data: new Uint8Array(row.data), mime: row.mime }; remember(key, v); return { ...v, cacheable: true }; }
    } catch (e) { console.warn("TTS-Cache nicht lesbar", e); }
    try {
      const data = await synthAzure(id, pct, text);
      const v = { data, mime: "audio/mpeg" };
      remember(key, v);
      prisma?.ttsClip.create({ data: { hash: key, voice: id, text, mime: v.mime, data: Buffer.from(data) } })
        .catch(() => { /* schon vorhanden oder DB nicht erreichbar */ });
      return { ...v, cacheable: true };
    } catch (e) {
      return { error: 502, message: String((e as Error).message) };
    }
  }
  const local = localUrl();
  if (local) {
    try {
      const r = await fetch(`${local}/tts?v=${encodeURIComponent(id)}&rate=${rate}&text=${encodeURIComponent(text)}`, { signal: AbortSignal.timeout(10000) });
      if (!r.ok) return { error: r.status, message: await r.text() };
      const mime = r.headers.get("content-type") || "audio/wav";
      return { data: new Uint8Array(await r.arrayBuffer()), mime, cacheable: (r.headers.get("cache-control") || "").includes("max-age") };
    } catch {
      return { error: 503, message: "lokaler Sprachserver nicht erreichbar" };
    }
  }
  // keine Server-Stimme → der Browser nimmt seine eigene Stimme
  return { error: 404, message: "unbekannte Stimme" };
}

export { localUrl };
