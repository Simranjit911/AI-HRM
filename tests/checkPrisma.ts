import path from "path"
import dotenv from "dotenv"

// Resolve .env from project root regardless of where the command is executed
dotenv.config({ path: path.resolve(import.meta.dirname, "../.env") })

import { PrismaPg } from "@prisma/adapter-pg"
import { PrismaClient } from "@prisma/client"

const connectionString = process.env.DATABASE_URL
if (!connectionString) {
  console.error("DATABASE_URL is not set")
  process.exit(1)
}

const adapter = new PrismaPg({ connectionString })
const prisma = new PrismaClient({ adapter })

async function main() {
  try {
    const result = await prisma.$queryRaw<
      Array<{ connected: number }>
    >`SELECT 1 as connected`
    console.log("Database connection successful via Prisma!", result)

    const inviteCount = await prisma.invite.count()
    console.log("Invite table query successful, count:", inviteCount)
  } catch (error) {
    console.error("Database connection failed:", error)
  } finally {
    await prisma.$disconnect()
  }
}

main()
