import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { Role, EmploymentStatus } from "@prisma/client";
import { getTeamEmployeeUserIds } from "@/lib/services/employee-service";

export async function GET() {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (user.role === Role.SYSTEM_ADMIN) {
      const employees = await prisma.employee.findMany({
        take: 50,
        include: {
          user: { select: { id: true, name: true, email: true, isActive: true, role: true } },
          department: { select: { id: true, name: true } },
        },
        orderBy: { createdAt: "desc" },
      });

      return NextResponse.json({
        users: employees.map((e) => ({
          id: e.id,
          userId: e.userId,
          name: e.user.name,
          email: e.user.email,
          role: e.user.role,
          isActive: e.user.isActive,
          status: e.status,
          department: e.department?.name ?? null,
          designation: e.designation,
          employeeCode: e.employeeCode,
        })),
      });
    }

    if (user.role === Role.MANAGER) {
      const directReportUserIds = await getTeamEmployeeUserIds(user.id);
      const team = await prisma.employee.findMany({
        where: { userId: { in: directReportUserIds } },
        include: {
          user: { select: { id: true, name: true, email: true, isActive: true, role: true } },
          department: { select: { id: true, name: true } },
        },
      });

      return NextResponse.json({
        users: team.map((e) => ({
          id: e.id,
          userId: e.userId,
          name: e.user.name,
          email: e.user.email,
          role: e.user.role,
          isActive: e.user.isActive,
          status: e.status,
          department: e.department?.name ?? null,
          designation: e.designation,
          employeeCode: e.employeeCode,
        })),
      });
    }

    // Role.EMPLOYEE
    const currentEmployee = await prisma.employee.findUnique({
      where: { userId: user.id },
      include: {
        department: {
          include: {
            employees: {
              where: { status: EmploymentStatus.ACTIVE },
              take: 10,
              include: {
                user: { select: { id: true, name: true, email: true } },
              },
            },
          },
        },
      },
    });

    const colleagues = currentEmployee?.department?.employees ?? [];

    return NextResponse.json({
      users: colleagues.map((e) => ({
        id: e.id,
        userId: e.userId,
        name: e.user.name,
        email: e.user.email,
        department: currentEmployee?.department?.name ?? null,
        designation: e.designation,
      })),
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to load users";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
