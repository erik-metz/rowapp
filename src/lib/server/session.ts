import "server-only";
import { connection } from "next/server";
import { auth } from "@/lib/auth/server";

/** Id of the signed-in user, or null. Marks the request as dynamic (reads cookies). */
export async function currentUserId(): Promise<string | null> {
  await connection();
  const { data: session } = await auth.getSession();
  return session?.user?.id ?? null;
}
