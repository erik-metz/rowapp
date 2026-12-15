import { withUser } from "@/lib/server/api";

/** Personal bests per plan key with the track of that run (ghost boat). */
export function GET() {
  return withUser(async (userId, store) => Response.json({ bests: await store.listBests(userId) }));
}
