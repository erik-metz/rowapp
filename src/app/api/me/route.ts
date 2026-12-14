import { connection } from "next/server";
import { auth } from "@/lib/auth/server";

/** Geschützte Prüfroute: angemeldeter Benutzer oder 401. */
export async function GET() {
  await connection();
  const { data: session } = await auth.getSession();
  if (!session?.user) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const { id, name, email } = session.user;
  return Response.json({ id, name, email });
}
