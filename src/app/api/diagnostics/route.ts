import { diagnosticPayload } from "@/lib/account/schemas";
import { readBody, withUser } from "@/lib/server/api";

/** Save the test mode's results (sent again and again while it runs; the last state counts). */
export function PUT(req: Request) {
  return withUser(async (userId, store) => {
    const d = await readBody(req, diagnosticPayload);
    if (d instanceof Response) return d;
    await store.saveDiagnostic(userId, d.id, { results: d.results, info: d.info });
    return new Response(null, { status: 204 });
  });
}
