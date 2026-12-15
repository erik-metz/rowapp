import { importPayload } from "@/lib/account/schemas";
import { readBody, withUser } from "@/lib/server/api";
import { importLocal } from "@/lib/server/workouts";

/** One batch of the browser's local history; workouts and tests that already exist are skipped. */
export function POST(req: Request) {
  return withUser(async (userId, store) => {
    const data = await readBody(req, importPayload);
    if (data instanceof Response) return data;
    return Response.json(await importLocal(store, userId, data));
  });
}
