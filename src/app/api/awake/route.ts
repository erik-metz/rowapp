import type { NextRequest } from "next/server";
import { localUrl } from "@/lib/server/tts";

/** Mac wach halten: nur mit lokalem Python-Server (caffeinate). Auf Vercel ohne Wirkung – dort reicht die Wake-Lock-API. */
export async function GET(req: NextRequest) {
  const local = localUrl();
  const s = Math.max(0, Math.min(600, Math.round(Number(req.nextUrl.searchParams.get("s") ?? "150") || 0)));
  if (local) {
    try { await fetch(`${local}/awake?s=${s}`, { cache: "no-store", signal: AbortSignal.timeout(2000) }); } catch { /* egal */ }
  }
  return new Response("ok", { headers: { "Cache-Control": "no-store" } });
}
