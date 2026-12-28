import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { PrismaClient } from "@prisma/client";

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) {
  throw new Error("DATABASE_URL must be set before connecting to MySQL.");
}

const parsedDatabaseUrl = new URL(databaseUrl);
const isLocalDatabase = ["localhost", "127.0.0.1", "::1"].includes(parsedDatabaseUrl.hostname);
const sslRequested = ["true", "1", "require", "required", "verify-ca", "verify-full"].includes(
  (parsedDatabaseUrl.searchParams.get("ssl") ?? parsedDatabaseUrl.searchParams.get("sslmode") ?? "").toLowerCase()
);

if (isLocalDatabase && !parsedDatabaseUrl.searchParams.has("allowPublicKeyRetrieval")) {
  parsedDatabaseUrl.searchParams.set("allowPublicKeyRetrieval", "true");
}

const adapter = sslRequested
  ? new PrismaMariaDb({
      host: parsedDatabaseUrl.hostname,
      port: parsedDatabaseUrl.port ? Number(parsedDatabaseUrl.port) : 3306,
      user: decodeURIComponent(parsedDatabaseUrl.username),
      password: decodeURIComponent(parsedDatabaseUrl.password),
      database: decodeURIComponent(parsedDatabaseUrl.pathname.slice(1)),
      ssl: true
    })
  : new PrismaMariaDb(parsedDatabaseUrl.toString());
export const prisma = new PrismaClient({ adapter });
