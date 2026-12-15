import "dotenv/config";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { PrismaClient } from "../generated/prisma/client";
import { getDatabaseUrl } from "./database-url";

export function createPrismaClient(): PrismaClient {
  return new PrismaClient({
    adapter: new PrismaBetterSqlite3({ url: getDatabaseUrl() }),
  });
}

const globalForPrisma = globalThis as typeof globalThis & {
  freelanceRpgPrisma?: PrismaClient;
};

export const db = globalForPrisma.freelanceRpgPrisma ?? createPrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.freelanceRpgPrisma = db;
}
