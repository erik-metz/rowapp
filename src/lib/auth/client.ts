"use client";
import { createAuthClient } from "@neon/auth/next";

/** Browser client: talks to /api/auth (same origin). */
export const authClient = createAuthClient();
