import path from "path";
import dotenv from "dotenv";

dotenv.config({ path: path.resolve(import.meta.dirname, "../.env") });

import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient, Prisma } from "@prisma/client";

async function main() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    console.error("❌ DATABASE_URL is not set");
    process.exit(1);
  }

  const adapter = new PrismaPg({ connectionString });
  const prisma = new PrismaClient({ adapter });

  console.log("🌱 Seeding Phase 2 defaults...");

  try {
    // 1. Default Leave Types
    const defaultLeaveTypes = [
      {
        name: "Annual Leave",
        defaultDaysPerYear: new Prisma.Decimal(20.0),
        halfDaySupported: true,
        requiresNote: false,
      },
      {
        name: "Sick Leave",
        defaultDaysPerYear: new Prisma.Decimal(10.0),
        halfDaySupported: true,
        requiresNote: false,
      },
      {
        name: "Casual Leave",
        defaultDaysPerYear: new Prisma.Decimal(7.0),
        halfDaySupported: true,
        requiresNote: false,
      },
      {
        name: "Unpaid Leave",
        defaultDaysPerYear: new Prisma.Decimal(0.0),
        halfDaySupported: true,
        requiresNote: true,
      },
    ];

    for (const lt of defaultLeaveTypes) {
      await prisma.leaveType.upsert({
        where: { name: lt.name },
        update: {
          defaultDaysPerYear: lt.defaultDaysPerYear,
          halfDaySupported: lt.halfDaySupported,
          requiresNote: lt.requiresNote,
          isActive: true,
        },
        create: {
          name: lt.name,
          defaultDaysPerYear: lt.defaultDaysPerYear,
          halfDaySupported: lt.halfDaySupported,
          requiresNote: lt.requiresNote,
          isActive: true,
        },
      });
      console.log(`✓ Leave type upserted: ${lt.name}`);
    }

    // 2. Active Work Schedule: 09:00 - 17:00, Mon-Fri (1-5), 10 min grace period
    const existingSchedule = await prisma.workSchedule.findFirst({
      where: { isActive: true },
    });

    if (!existingSchedule) {
      const schedule = await prisma.workSchedule.create({
        data: {
          name: "Standard Work Hours",
          startTime: "09:00",
          endTime: "17:00",
          graceMinutes: 10,
          breakMinutes: 0,
          workingDays: [1, 2, 3, 4, 5],
          isActive: true,
        },
      });
      console.log(`✓ Active work schedule created: ${schedule.name} (09:00 - 17:00, Mon-Fri, 10m grace)`);
    } else {
      console.log(`✓ Active work schedule already exists: ${existingSchedule.name}`);
    }

    // 3. Holidays
    const currentYear = new Date().getFullYear();
    const newYearDate = new Date(Date.UTC(currentYear, 0, 1));
    await prisma.holiday.upsert({
      where: { date: newYearDate },
      update: { name: "New Year's Day", isRecurringYearly: true },
      create: {
        name: "New Year's Day",
        date: newYearDate,
        isRecurringYearly: true,
      },
    });
    console.log(`✓ Holiday seeded: New Year's Day`);

    console.log("✅ Phase 2 seeding completed successfully!");
  } catch (error) {
    console.error("❌ Seeding failed:", error);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

main();
