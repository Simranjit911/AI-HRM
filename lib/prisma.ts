import { Pool } from "pg";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
  pool: Pool | undefined;
  warmTimer: ReturnType<typeof setInterval> | undefined;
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
      max: 10,
      // Remote databases (e.g. Neon) pay a multi-second TLS handshake per new
      // connection, so keep pooled connections alive for reuse across requests.
      idleTimeoutMillis: 300_000,
      connectionTimeoutMillis: 15_000,
      keepAlive: true,
      keepAliveInitialDelayMillis: 10_000,
    });

  if (process.env.NODE_ENV !== "production") {
    globalForPrisma.pool = pool;
  }

  const adapter = new PrismaPg(pool);

  const client = new PrismaClient({
    adapter,
    transactionOptions: {
      maxWait: 15000, // 15 seconds to acquire a connection from pool
      timeout: 30000, // 30 seconds for transaction execution
    },
    log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
  });

  // Warm a few connections in the background so the first requests are not
  // stalled by connection establishment.
  for (let i = 0; i < 3; i++) {
    void client.$queryRaw`SELECT 1`.catch(() => {});
  }

  return client;
}

export const prisma = globalForPrisma.prisma ?? createPrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}

// In development, keep the pool (and therefore the remote compute) warm across
// idle periods so route navigation does not pay recurring handshake costs.
if (process.env.NODE_ENV === "development" && !globalForPrisma.warmTimer) {
  globalForPrisma.warmTimer = setInterval(() => {
    void prisma.$queryRaw`SELECT 1`.catch(() => {});
  }, 4 * 60 * 1000);
  if (typeof globalForPrisma.warmTimer.unref === "function") {
    globalForPrisma.warmTimer.unref();
  }
}

export default prisma;
