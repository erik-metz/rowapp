import { connection } from "next/server";
import { listVoices } from "@/lib/server/tts";

/** Liste der Server-Stimmen (leer = nur Browser-Stimmen). */
export async function GET() {
  await connection(); // hängt von Umgebungsvariablen/lokalem Server ab, nicht vorab erzeugen
  return Response.json(await listVoices(), { headers: { "Cache-Control": "no-store" } });
}
