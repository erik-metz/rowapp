import { workoutPayload } from "@/lib/account/schemas";
import { toSummary } from "@/lib/account/workoutRow";
import { jsonError, readBody, withUser } from "@/lib/server/api";
import { saveWorkout } from "@/lib/server/workouts";

/** Final upload at the end of the workout; also updates the personal best. Repeating it is harmless. */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return withUser(async (userId, store) => {
    const p = await readBody(req, workoutPayload);
    if (p instanceof Response) return p;
    if (p.id !== id) return jsonError(400, "id: does not match the URL");
    return Response.json({ workout: toSummary(await saveWorkout(store, userId, p, true)) });
  });
}
