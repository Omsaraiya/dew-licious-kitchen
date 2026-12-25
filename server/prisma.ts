import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { PrismaClient } from "@prisma/client";

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) {
  throw new Error("DATABASE_URL must be set before connecting to MySQL.");
}

const adapter = new PrismaMariaDb(databaseUrl);
export const prisma = new PrismaClient({ adapter });
