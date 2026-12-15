import "server-only";
import type { z } from "zod";
import { issueText } from "@/lib/account/schemas";
import { db } from "./db";
import { prismaStore } from "./prismaStore";
import { currentUserId } from "./session";
import type { AppStore } from "./store";

let storeOverride: AppStore | null = null;
/** Tests replace the database with an in-memory store. */
export function setStoreForTests(s: AppStore | null) { storeOverride = s; }

let cached: AppStore | null = null;
function getStore(): AppStore | null {
  if (storeOverride) return storeOverride;
  if (cached) return cached;
  const client = db();
  cached = client ? prismaStore(client) : null;
  return cached;
}

export const jsonError = (status: number, error: string) => Response.json({ error }, { status });

/** Run a handler for the signed-in user: 401 when signed out, 503 without a database. */
export async function withUser(handler: (userId: string, store: AppStore) => Promise<Response>): Promise<Response> {
  const userId = await currentUserId();
  if (!userId) return jsonError(401, "Unauthorized");
  const store = getStore();
  if (!store) return jsonError(503, "No database configured");
  return handler(userId, store);
}

/** Parse and validate a JSON body; a Response (400) on failure. */
export async function readBody<S extends z.ZodType>(req: Request, schema: S): Promise<z.infer<S> | Response> {
  let body: unknown;
  try { body = await req.json(); } catch { return jsonError(400, "Invalid JSON"); }
  const r = schema.safeParse(body);
  return r.success ? r.data : jsonError(400, issueText(r.error));
}
