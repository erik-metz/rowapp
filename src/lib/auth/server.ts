import { createNeonAuth } from "@neon/auth/next/server";

/** Neon Auth (gemanagtes Better Auth). Login-Oberfläche und Profil folgen in Plan 2. */
export const auth = createNeonAuth({
  baseUrl: process.env.NEON_AUTH_BASE_URL!,
  cookies: { secret: process.env.NEON_AUTH_COOKIE_SECRET! },
});
