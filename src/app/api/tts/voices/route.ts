import { connection, type NextRequest } from "next/server";
import { listVoices, parseLang } from "@/lib/server/tts";

/** Server voices for a language: GET /api/tts/voices?lang=<locale> (without `lang`: all). Empty = browser voices only. */
export async function GET(req: NextRequest) {
  await connection(); // depends on env variables / the local server, do not prerender
  const lang = parseLang(req.nextUrl.searchParams.get("lang"));
  return Response.json(await listVoices(lang), { headers: { "Cache-Control": "no-store" } });
}
