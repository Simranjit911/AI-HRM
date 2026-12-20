import { Pool } from "pg";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
  pool: Pool | undefined;
};

function createPrismaClient(): PrismaClient {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL is not set");
  }

  const pool =
    globalForPrisma.pool ??
    new Pool({
      connectionString,
      max: parsePoolSize(process.env.DB_POOL_MAX, 6),
      // Remote databases (e.g. Neon) pay a multi-second TLS handshake per new
      // connection, so keep pooled connections alive for reuse across requests.
      idleTimeoutMillis: 300_000,
      connectionTimeoutMillis: 10_000,
      keepAlive: true,
      keepAliveInitialDelayMillis: 10_000,
    });

  globalForPrisma.pool = pool;

  const adapter = new PrismaPg(pool);

  const client = new PrismaClient({
    adapter,
    transactionOptions: {
      maxWait: 15000, // 15 seconds to acquire a connection from pool
      timeout: 30000, // 30 seconds for transaction execution
    },
    log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
  });

  return client;
}

function parsePoolSize(value: string | undefined, fallback: number): number {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed >= 2 && parsed <= 20
    ? parsed
    : fallback;
}

export const prisma = globalForPrisma.prisma ?? createPrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}

export default prisma;
