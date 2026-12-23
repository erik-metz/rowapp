import { toTestSummary } from "@/lib/account/workoutRow";
import { withUser } from "@/lib/server/api";

/** Everything stored about the user as one JSON file ("My data"). */
export function GET() {
  return withUser(async (userId, store) => {
    const list = await store.listWorkouts(userId, 100000);
    const workouts = [];
    for (const w of list) workouts.push(await store.workoutDetail(userId, w.clientId));
    const body = {
      exportedAt: new Date().toISOString(),
      userId,
      profile: await store.getProfile(userId),
      workouts,
      tests: (await store.listTests(userId)).map(toTestSummary),
      diagnostics: await store.listDiagnostics(userId),
      personalBests: (await store.listBests(userId)).map(({ track: _t, ...b }) => { void _t; return b; }),
    };
    return new Response(JSON.stringify(body, null, 1), {
      headers: {
        "content-type": "application/json; charset=utf-8",
        "content-disposition": `attachment; filename="rowapp-export-${body.exportedAt.slice(0, 10)}.json"`,
      },
    });
  });
}
