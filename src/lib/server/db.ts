import "server-only";
import { PrismaNeon } from "@prisma/adapter-neon";
import { PrismaClient } from "@/generated/prisma/client";

/** Prisma client over the Neon driver (pooled connection). null when no database is configured. */
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient | null };

export function db(): PrismaClient | null {
  if (globalForPrisma.prisma !== undefined) return globalForPrisma.prisma;
  const url = process.env.DATABASE_URL;
  globalForPrisma.prisma = url ? new PrismaClient({ adapter: new PrismaNeon({ connectionString: url }) }) : null;
  return globalForPrisma.prisma;
}
