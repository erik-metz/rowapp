import { connection, type NextRequest } from "next/server";
import { parseLang, synthesize } from "@/lib/server/tts";

/** Announcement: GET /api/tts?v=<voice>&rate=<speed>&text=<text>[&lang=<locale>]
 *  Azure Speech (cached) or the local Python server; otherwise 404 → the browser speaks itself.
 *  The voice id determines the language; `lang`, if given, must match it. */
export async function GET(req: NextRequest) {
  await connection();
  const q = req.nextUrl.searchParams;
  const id = q.get("v") || "";
  const text = (q.get("text") || "").slice(0, 400);
  const rate = Math.max(0.6, Math.min(1.6, Number(q.get("rate") || "1") || 1));
  if (!id || !text) return new Response("unknown voice", { status: 404 });
  const out = await synthesize(id, text, rate, parseLang(q.get("lang")));
  if ("error" in out) return new Response(out.message, { status: out.error, headers: { "Cache-Control": "no-store" } });
  return new Response(out.data as BodyInit, {
    headers: {
      "Content-Type": out.mime,
      "Content-Length": String(out.data.byteLength),
      // same URL = same text/voice/speed → browser and CDN may cache for a long time
      "Cache-Control": out.cacheable ? "public, max-age=86400, s-maxage=31536000, immutable" : "no-store",
    },
  });
}
