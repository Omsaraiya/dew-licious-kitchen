import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { PrismaClient } from "@prisma/client";

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) {
  throw new Error("DATABASE_URL must be set before connecting to MySQL.");
}

const parsedDatabaseUrl = new URL(databaseUrl);
const isLocalDatabase = ["localhost", "127.0.0.1", "::1"].includes(parsedDatabaseUrl.hostname);

if (isLocalDatabase && !parsedDatabaseUrl.searchParams.has("allowPublicKeyRetrieval")) {
  parsedDatabaseUrl.searchParams.set("allowPublicKeyRetrieval", "true");
}

const adapter = new PrismaMariaDb(parsedDatabaseUrl.toString());
export const prisma = new PrismaClient({ adapter });
