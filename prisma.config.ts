// Prisma-CLI-Konfiguration. Verbindungsdaten kommen aus .env.local (lokal) bzw. den Vercel-Umgebungsvariablen.
import { config } from "dotenv";
import { defineConfig } from "prisma/config";

config({ path: ".env.local", quiet: true });
config({ quiet: true });

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations" },
  // Migrationen über die direkte (nicht gepoolte) Verbindung
  datasource: { url: process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL ?? "" },
});
