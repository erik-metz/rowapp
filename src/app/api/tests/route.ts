import { testPayload } from "@/lib/account/schemas";
import { toTestSummary } from "@/lib/account/workoutRow";
import { readBody, withUser } from "@/lib/server/api";
import { importLocal } from "@/lib/server/workouts";

/** Step tests, newest first. */
export function GET() {
  return withUser(async (userId, store) => Response.json({ tests: (await store.listTests(userId)).map(toTestSummary) }));
}

/** Save one step test (idempotent by its date). */
export function POST(req: Request) {
  return withUser(async (userId, store) => {
    const t = await readBody(req, testPayload);
    if (t instanceof Response) return t;
    const r = await importLocal(store, userId, { workouts: [], tests: [t] });
    return Response.json(r.tests, { status: r.tests.created ? 201 : 200 });
  });
}
