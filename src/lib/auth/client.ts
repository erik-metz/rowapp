"use client";
import { createAuthClient } from "@neon/auth/next";

/** Browser-Client: spricht mit /api/auth (gleiche Herkunft). */
export const authClient = createAuthClient();
