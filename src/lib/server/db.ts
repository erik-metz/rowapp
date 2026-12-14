import "server-only";
import { PrismaNeon } from "@prisma/adapter-neon";
import { PrismaClient } from "@/generated/prisma/client";

/** Prisma-Client über den Neon-Treiber (gepoolte Verbindung). null, wenn keine Datenbank konfiguriert ist. */
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient | null };

export function db(): PrismaClient | null {
  if (globalForPrisma.prisma !== undefined) return globalForPrisma.prisma;
  const url = process.env.DATABASE_URL;
  globalForPrisma.prisma = url ? new PrismaClient({ adapter: new PrismaNeon({ connectionString: url }) }) : null;
  return globalForPrisma.prisma;
}
