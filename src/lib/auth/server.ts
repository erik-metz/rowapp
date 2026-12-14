import { createNeonAuth } from "@neon/auth/next/server";

/** Neon Auth (managed Better Auth). Login UI and profile follow in plan 2. */
export const auth = createNeonAuth({
  baseUrl: process.env.NEON_AUTH_BASE_URL!,
  cookies: { secret: process.env.NEON_AUTH_COOKIE_SECRET! },
});
