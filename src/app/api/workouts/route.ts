import { workoutPayload } from "@/lib/account/schemas";
import { toSummary } from "@/lib/account/workoutRow";
import { readBody, withUser } from "@/lib/server/api";
import { saveWorkout } from "@/lib/server/workouts";

/** The user's workouts, newest first (summaries only). */
export function GET(req: Request) {
  return withUser(async (userId, store) => {
    const limit = Math.min(1000, Math.max(1, Number(new URL(req.url).searchParams.get("limit")) || 500));
    return Response.json({ workouts: (await store.listWorkouts(userId, limit)).map(toSummary) });
  });
}

/** Start a workout (idempotent by its client id). */
export function POST(req: Request) {
  return withUser(async (userId, store) => {
    const p = await readBody(req, workoutPayload);
    if (p instanceof Response) return p;
    const w = await saveWorkout(store, userId, p, false);
    return Response.json({ workout: toSummary(w) }, { status: 201 });
  });
}
