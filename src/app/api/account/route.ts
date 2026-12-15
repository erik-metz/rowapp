import { withUser } from "@/lib/server/api";

/** Delete the account: all RowApp data, then the Neon Auth user with its sessions. The browser signs out afterwards. */
export function DELETE() {
  return withUser(async (userId, store) => {
    await store.deleteUserData(userId);
    const userDeleted = await store.deleteAuthUser(userId);
    return Response.json({ dataDeleted: true, userDeleted });
  });
}
