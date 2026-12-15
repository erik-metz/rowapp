import { profilePatch } from "@/lib/account/schemas";
import { jsonError, readBody, withUser } from "@/lib/server/api";

/** The signed-in user's profile (null before the first save). */
export function GET() {
  return withUser(async (userId, store) => Response.json({ profile: await store.getProfile(userId) }));
}

/** Create or update the profile (partial). Creating it needs a name. */
export function PUT(req: Request) {
  return withUser(async (userId, store) => {
    const patch = await readBody(req, profilePatch);
    if (patch instanceof Response) return patch;
    if (!patch.name && !(await store.getProfile(userId))) return jsonError(400, "name: required");
    return Response.json({ profile: await store.saveProfile(userId, patch) });
  });
}
