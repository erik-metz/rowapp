import { clientId, workoutPayload } from "@/lib/account/schemas";
import { toSummary } from "@/lib/account/workoutRow";
import { jsonError, readBody, withUser } from "@/lib/server/api";
import { deleteWorkout, saveWorkout } from "@/lib/server/workouts";

type Ctx = { params: Promise<{ id: string }> };

/** Workout detail with track, heart rate and stroke rows. Other users' workouts are 404. */
export async function GET(_req: Request, { params }: Ctx) {
  const { id } = await params;
  return withUser(async (userId, store) => {
    const w = clientId.safeParse(id).success ? await store.workoutDetail(userId, id) : null;
    return w ? Response.json({ workout: w }) : jsonError(404, "Not found");
  });
}

/** Checkpoint during the workout (about once a minute): the data so far replaces the stored data. */
export async function PATCH(req: Request, { params }: Ctx) {
  const { id } = await params;
  return withUser(async (userId, store) => {
    const p = await readBody(req, workoutPayload);
    if (p instanceof Response) return p;
    if (p.id !== id) return jsonError(400, "id: does not match the URL");
    return Response.json({ workout: toSummary(await saveWorkout(store, userId, p, false)) });
  });
}

export async function DELETE(_req: Request, { params }: Ctx) {
  const { id } = await params;
  return withUser(async (userId, store) => {
    const ok = clientId.safeParse(id).success && (await deleteWorkout(store, userId, id));
    return ok ? new Response(null, { status: 204 }) : jsonError(404, "Not found");
  });
}
