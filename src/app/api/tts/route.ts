import type { NextRequest } from "next/server";
import { synthesize } from "@/lib/server/tts";

/** Sprachansage: GET /api/tts?v=<stimme>&rate=<tempo>&text=<text>
 *  Azure Speech (mit Zwischenspeicher) oder lokaler Python-Server; sonst 404 → der Browser spricht selbst. */
export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams;
  const id = q.get("v") || "";
  const text = (q.get("text") || "").slice(0, 400);
  const rate = Math.max(0.6, Math.min(1.6, Number(q.get("rate") || "1") || 1));
  if (!id || !text) return new Response("unbekannte Stimme", { status: 404 });
  const out = await synthesize(id, text, rate);
  if ("error" in out) return new Response(out.message, { status: out.error, headers: { "Cache-Control": "no-store" } });
  return new Response(out.data as BodyInit, {
    headers: {
      "Content-Type": out.mime,
      "Content-Length": String(out.data.byteLength),
      // gleiche URL = gleicher Text/Stimme/Tempo → Browser und CDN dürfen lange zwischenspeichern
      "Cache-Control": out.cacheable ? "public, max-age=86400, s-maxage=31536000, immutable" : "no-store",
    },
  });
}
