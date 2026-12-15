import { clientId } from "@/lib/account/schemas";
import { jsonError, withUser } from "@/lib/server/api";

type Ctx = { params: Promise<{ id: string }> };

/** Delete one step test. Other users' tests are 404. */
export async function DELETE(_req: Request, { params }: Ctx) {
  const { id } = await params;
  return withUser(async (userId, store) => {
    const ok = clientId.safeParse(id).success && (await store.deleteTest(userId, id));
    return ok ? new Response(null, { status: 204 }) : jsonError(404, "Not found");
  });
}
