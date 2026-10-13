import path from "path";
import dotenv from "dotenv";

dotenv.config({ path: path.resolve(import.meta.dirname, "../.env") });

import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient, Role } from "@prisma/client";
import bcrypt from "bcryptjs";

function getArg(flag: string): string | undefined {
  const index = process.argv.indexOf(flag);
  if (index !== -1 && index + 1 < process.argv.length) {
    return process.argv[index + 1];
  }
  return undefined;
}

async function main() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    console.error("❌ DATABASE_URL is not set");
    process.exit(1);
  }

  const email = (getArg("--email") || process.env.ADMIN_EMAIL || "admin@example.com").toLowerCase().trim();
  const name = getArg("--name") || process.env.ADMIN_NAME || "System Administrator";
  const password = getArg("--password") || process.env.ADMIN_PASSWORD || "AdminPassword123!";

  const adapter = new PrismaPg({ connectionString });
  const prisma = new PrismaClient({ adapter });

  console.log(`\nInitializing admin user: ${email}...`);

  try {
    const existing = await prisma.user.findUnique({
      where: { email },
      include: { employee: true },
    });

    if (existing) {
      if (existing.role === Role.SYSTEM_ADMIN) {
        console.log(`ℹ️ User ${email} already exists and is already a SYSTEM_ADMIN. Password was NOT changed.`);
      } else {
        await prisma.user.update({
          where: { id: existing.id },
          data: { role: Role.SYSTEM_ADMIN },
        });
        console.log(`✅ Promoted existing user ${email} to SYSTEM_ADMIN. Existing password was preserved.`);
      }

      if (!existing.employee) {
        const count = await prisma.employee.count();
        const employeeCode = `EMP-${(count + 1).toString().padStart(4, "0")}`;
        await prisma.employee.create({
          data: {
            userId: existing.id,
            employeeCode,
            designation: "System Administrator",
            joinedAt: new Date(),
          },
        });
        console.log(`✅ Created associated Employee record: ${employeeCode}`);
      }
      return;
    }

    const passwordHash = await bcrypt.hash(password, 12);

    const user = await prisma.user.create({
      data: {
        email,
        name,
        passwordHash,
        role: Role.SYSTEM_ADMIN,
        emailVerified: new Date(),
        isActive: true,
      },
    });

    const count = await prisma.employee.count();
    const employeeCode = `EMP-${(count + 1).toString().padStart(4, "0")}`;

    const employee = await prisma.employee.create({
      data: {
        userId: user.id,
        employeeCode,
        designation: "System Administrator",
        joinedAt: new Date(),
      },
    });

    console.log(`\n🎉 Admin user created successfully!`);
    console.log(`Email:         ${user.email}`);
    console.log(`Role:          ${user.role}`);
    console.log(`Employee Code: ${employee.employeeCode}`);
    console.log(`Password:      ${password}\n`);
  } catch (error) {
    console.error("❌ Failed to create admin:", error);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

main();
