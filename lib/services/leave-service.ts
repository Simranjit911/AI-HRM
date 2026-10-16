import { HalfDay, LeaveRequestStatus, NotificationType, Prisma, Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { env } from "@/lib/env";
import { recordAudit } from "./audit-service";
import { notify } from "./notification-service";
import { canAccessEmployee } from "@/lib/authorization/access";

export interface LeaveActor {
  id: string;
  role: Role;
  name?: string;
  email?: string;
}

export interface CreateLeaveInput {
  employeeId?: string;
  leaveTypeId: string;
  startDate: Date | string;
  endDate: Date | string;
  halfDay?: HalfDay;
  reason?: string | null;
  attachmentDocumentId?: string | null;
}

export interface ListLeaveFilters {
  status?: LeaveRequestStatus;
  employeeId?: string;
  year?: number;
  startDate?: Date;
  endDate?: Date;
  page?: number;
  pageSize?: number;
}

/**
 * Ensures leave balance records are provisioned lazily for an employee for the given year.
 */
export async function ensureBalances(employeeId: string, year: number, tx?: Prisma.TransactionClient) {
  const db = tx ?? prisma;
  const leaveTypes = await db.leaveType.findMany({
    where: { isActive: true },
  });

  const balances = [];
  for (const lt of leaveTypes) {
    const balance = await db.leaveBalance.upsert({
      where: {
        employeeId_leaveTypeId_year: {
          employeeId,
          leaveTypeId: lt.id,
          year,
        },
      },
      update: {},
      create: {
        employeeId,
        leaveTypeId: lt.id,
        year,
        entitledDays: lt.defaultDaysPerYear,
        usedDays: new Prisma.Decimal(0.0),
      },
      include: {
        leaveType: true,
      },
    });
    balances.push(balance);
  }
  return balances;
}

/**
 * Calculates workdays excluding configured non-working days and holidays.
 */
export async function calculateLeaveDays(
  startDate: Date,
  endDate: Date,
  halfDay: HalfDay = HalfDay.NONE
): Promise<number> {
  if (halfDay !== HalfDay.NONE) {
    return 0.5;
  }

  const [schedule, holidays] = await Promise.all([
    prisma.workSchedule.findFirst({
      where: { isActive: true },
    }),
    prisma.holiday.findMany(),
  ]);

  const workingDays = schedule?.workingDays || [1, 2, 3, 4, 5]; // Default Mon-Fri

  let count = 0;
  const cur = new Date(startDate);
  cur.setHours(0, 0, 0, 0);

  const end = new Date(endDate);
  end.setHours(0, 0, 0, 0);

  while (cur <= end) {
    // getDay(): 0 is Sunday, 1 is Monday ... 6 is Saturday
    const isoDay = cur.getDay() === 0 ? 7 : cur.getDay();

    if (workingDays.includes(isoDay)) {
      // Check if current date is a holiday
      const curYear = cur.getFullYear();
      const curMonth = cur.getMonth();
      const curDate = cur.getDate();

      const isHoliday = holidays.some((h) => {
        const hDate = new Date(h.date);
        if (h.isRecurringYearly) {
          return hDate.getMonth() === curMonth && hDate.getDate() === curDate;
        }
        return (
          hDate.getFullYear() === curYear &&
          hDate.getMonth() === curMonth &&
          hDate.getDate() === curDate
        );
      });

      if (!isHoliday) {
        count += 1.0;
      }
    }

    cur.setDate(cur.getDate() + 1);
  }

  return count;
}

/**
 * Submits a new leave request with schedule validation and balance verification.
 */
export async function createLeaveRequest(actor: LeaveActor, input: CreateLeaveInput) {
  const start = new Date(input.startDate);
  start.setHours(0, 0, 0, 0);

  const end = new Date(input.endDate);
  end.setHours(0, 0, 0, 0);

  if (end < start) {
    throw new Error("End date cannot be earlier than start date");
  }

  // Determine target employee
  let employeeId = input.employeeId;
  if (!employeeId || actor.role !== Role.SYSTEM_ADMIN) {
    const emp = await prisma.employee.findUnique({
      where: { userId: actor.id },
      select: { id: true, userId: true, managerId: true },
    });
    if (!emp) {
      throw new Error("Active employee profile not found for user");
    }
    employeeId = emp.id;
  }

  const employee = await prisma.employee.findUnique({
    where: { id: employeeId },
    include: {
      user: true,
      manager: {
        include: { user: true },
      },
    },
  });

  if (!employee) {
    throw new Error("Employee not found");
  }

  const leaveType = await prisma.leaveType.findUnique({
    where: { id: input.leaveTypeId },
  });

  if (!leaveType || !leaveType.isActive) {
    throw new Error("Invalid or inactive leave type");
  }

  const halfDay = input.halfDay ?? HalfDay.NONE;
  if (halfDay !== HalfDay.NONE) {
    if (!leaveType.halfDaySupported) {
      throw new Error("Half-day leave is not supported for this leave type");
    }
    if (start.getTime() !== end.getTime()) {
      throw new Error("Half-day leave requests must be for a single date");
    }
  }

  if (leaveType.requiresNote && (!input.reason || !input.reason.trim())) {
    throw new Error("A reason/note is required for this leave type");
  }

  // Check overlapping requests (PENDING or APPROVED)
  const overlapping = await prisma.leaveRequest.findFirst({
    where: {
      employeeId,
      status: { in: [LeaveRequestStatus.PENDING, LeaveRequestStatus.APPROVED] },
      startDate: { lte: end },
      endDate: { gte: start },
    },
  });

  if (overlapping) {
    throw new Error("You already have an existing pending or approved leave request overlapping this date range");
  }

  const requestYear = start.getFullYear();
  await ensureBalances(employeeId, requestYear);

  const calculatedDays = await calculateLeaveDays(start, end, halfDay);
  if (calculatedDays <= 0) {
    throw new Error("The selected date range contains no working days");
  }

  // Check available balance
  const balance = await prisma.leaveBalance.findUnique({
    where: {
      employeeId_leaveTypeId_year: {
        employeeId,
        leaveTypeId: leaveType.id,
        year: requestYear,
      },
    },
  });

  if (!balance) {
    throw new Error("Could not find or initialize leave balance for this year");
  }

  const entitled = balance.entitledDays.toNumber();
  const used = balance.usedDays.toNumber();
  const isUnpaid = leaveType.defaultDaysPerYear.toNumber() === 0;

  if (!isUnpaid && used + calculatedDays > entitled) {
    const remaining = (entitled - used).toFixed(1);
    throw new Error(
      `Insufficient leave balance. Requested ${calculatedDays} days, but only ${remaining} days remain in your balance.`
    );
  }

  const request = await prisma.leaveRequest.create({
    data: {
      employeeId,
      leaveTypeId: leaveType.id,
      startDate: start,
      endDate: end,
      halfDay,
      days: new Prisma.Decimal(calculatedDays), // Frozen at creation time
      reason: input.reason?.trim() || null,
      attachmentDocumentId: input.attachmentDocumentId || null,
      status: LeaveRequestStatus.PENDING,
    },
    include: {
      leaveType: true,
      employee: {
        include: { user: true },
      },
    },
  });

  await recordAudit({
    actorUserId: actor.id,
    action: "leave.created",
    resourceType: "LeaveRequest",
    resourceId: request.id,
    changes: {
      employeeId,
      leaveTypeId: leaveType.id,
      days: calculatedDays,
      startDate: start,
      endDate: end,
    },
  });

  // Notify manager if assigned
  if (employee.manager?.user?.id) {
    await notify({
      recipientUserId: employee.manager.user.id,
      type: NotificationType.LEAVE_APPLIED,
      title: "New Leave Application",
      body: `${employee.user.name} applied for ${calculatedDays} day(s) of ${leaveType.name}.`,
      linkUrl: "/approvals",
      actorUserId: actor.id,
      resourceType: "LeaveRequest",
      resourceId: request.id,
      dedupeKey: `leave_apply_${request.id}`,
    });
  }

  return request;
}

/**
 * Reviews a pending leave request (APPROVED or REJECTED) with guarded atomic deduction.
 */
export async function decideLeaveRequest(
  actor: LeaveActor,
  id: string,
  decision: "APPROVED" | "REJECTED",
  comment?: string | null
) {
  return prisma.$transaction(async (tx) => {
    // 1. Fetch request with row check
    const request = await tx.leaveRequest.findUnique({
      where: { id },
      include: {
        employee: {
          include: {
            user: true,
            manager: true,
          },
        },
        leaveType: true,
      },
    });

    if (!request) {
      throw new Error("Leave request not found");
    }

    if (request.status !== LeaveRequestStatus.PENDING) {
      throw new Error("Conflict: This leave request has already been reviewed or cancelled");
    }

    // Authorization: actor must be manager of the employee or SYSTEM_ADMIN
    const isAdmin = actor.role === Role.SYSTEM_ADMIN;
    let isManager = false;
    if (actor.role === Role.MANAGER) {
      const managerEmp = await tx.employee.findUnique({
        where: { userId: actor.id },
        select: { id: true },
      });
      isManager = !!(managerEmp && request.employee.managerId === managerEmp.id);
    }

    if (!isAdmin && !isManager) {
      throw new Error("You do not have permission to review this leave request");
    }

    const requestYear = request.startDate.getFullYear();
    const daysToDeduct = request.days.toNumber();
    const isUnpaid = request.leaveType.defaultDaysPerYear.toNumber() === 0;

    // 2. If approved, deduct balance atomically with guard
    if (decision === LeaveRequestStatus.APPROVED) {
      const balance = await tx.leaveBalance.findUnique({
        where: {
          employeeId_leaveTypeId_year: {
            employeeId: request.employeeId,
            leaveTypeId: request.leaveTypeId,
            year: requestYear,
          },
        },
      });

      if (!balance) {
        throw new Error("Leave balance record not found for this employee and year");
      }

      if (!isUnpaid && balance.usedDays.toNumber() + daysToDeduct > balance.entitledDays.toNumber()) {
        throw new Error("Cannot approve request: remaining balance is insufficient for this deduction");
      }

      // Atomic balance deduction
      await tx.leaveBalance.update({
        where: { id: balance.id },
        data: {
          usedDays: { increment: request.days },
        },
      });
    }

    // 3. Conditional update: only succeeds if status is still PENDING
    const updateResult = await tx.leaveRequest.updateMany({
      where: {
        id,
        status: LeaveRequestStatus.PENDING,
      },
      data: {
        status: decision,
        reviewedById: actor.id,
        reviewedAt: new Date(),
        reviewComment: comment?.trim() || null,
      },
    });

    if (updateResult.count === 0) {
      throw new Error("Conflict: This leave request was already decided by another transaction");
    }

    await recordAudit(
      {
        actorUserId: actor.id,
        action: decision === LeaveRequestStatus.APPROVED ? "leave.approve" : "leave.reject",
        resourceType: "LeaveRequest",
        resourceId: id,
        changes: {
          status: { from: LeaveRequestStatus.PENDING, to: decision },
          comment,
        },
      },
      tx
    );

    // Notify employee
    await notify(
      {
        recipientUserId: request.employee.userId,
        type: NotificationType.LEAVE_DECISION,
        title: `Leave Request ${decision === LeaveRequestStatus.APPROVED ? "Approved" : "Rejected"}`,
        body: `Your request for ${request.days} day(s) of ${request.leaveType.name} was ${decision.toLowerCase()}.`,
        linkUrl: "/leave",
        actorUserId: actor.id,
        resourceType: "LeaveRequest",
        resourceId: id,
        dedupeKey: `leave_decide_${id}_${decision}`,
      },
      tx
    );

    return { success: true, status: decision };
  });
}

/**
 * Cancels a leave request and restores balance if previously approved.
 */
export async function cancelLeaveRequest(actor: LeaveActor, id: string) {
  return prisma.$transaction(async (tx) => {
    const request = await tx.leaveRequest.findUnique({
      where: { id },
      include: {
        employee: true,
        leaveType: true,
      },
    });

    if (!request) {
      throw new Error("Leave request not found");
    }

    if (request.status === LeaveRequestStatus.CANCELLED) {
      throw new Error("Leave request is already cancelled");
    }

    // Authorization: Requester or SYSTEM_ADMIN
    const isOwner = request.employee.userId === actor.id;
    const isAdmin = actor.role === Role.SYSTEM_ADMIN;

    if (!isOwner && !isAdmin) {
      throw new Error("You do not have permission to cancel this leave request");
    }

    // If already approved, restore deducted days
    if (request.status === LeaveRequestStatus.APPROVED) {
      const requestYear = request.startDate.getFullYear();
      await tx.leaveBalance.update({
        where: {
          employeeId_leaveTypeId_year: {
            employeeId: request.employeeId,
            leaveTypeId: request.leaveTypeId,
            year: requestYear,
          },
        },
        data: {
          usedDays: { decrement: request.days },
        },
      });
    }

    const updated = await tx.leaveRequest.update({
      where: { id },
      data: {
        status: LeaveRequestStatus.CANCELLED,
      },
    });

    await recordAudit(
      {
        actorUserId: actor.id,
        action: "leave.cancelled",
        resourceType: "LeaveRequest",
        resourceId: id,
        changes: { previousStatus: request.status, newStatus: LeaveRequestStatus.CANCELLED },
      },
      tx
    );

    return updated;
  });
}

/**
 * Lists leave requests with role-based scoping and filters.
 */
export async function listLeaveRequests(actor: LeaveActor, filters: ListLeaveFilters = {}) {
  const page = Math.max(1, filters.page ?? 1);
  const pageSize = Math.min(100, Math.max(1, filters.pageSize ?? 20));
  const skip = (page - 1) * pageSize;

  const where: Prisma.LeaveRequestWhereInput = {};

  // Role scoping
  if (actor.role === Role.EMPLOYEE) {
    const emp = await prisma.employee.findUnique({
      where: { userId: actor.id },
      select: { id: true },
    });
    if (!emp) return { items: [], total: 0, page, pageSize, totalPages: 0 };
    where.employeeId = emp.id;
  } else if (actor.role === Role.MANAGER) {
    const managerEmp = await prisma.employee.findUnique({
      where: { userId: actor.id },
      select: { id: true },
    });
    if (!managerEmp) return { items: [], total: 0, page, pageSize, totalPages: 0 };

    if (filters.employeeId) {
      // Check if employee is in team or self
      const allowed = await canAccessEmployee(actor, filters.employeeId);
      if (!allowed) throw new Error("Cannot access leave requests for this employee");
      where.employeeId = filters.employeeId;
    } else {
      where.OR = [
        { employeeId: managerEmp.id },
        { employee: { managerId: managerEmp.id } },
      ];
    }
  } else if (filters.employeeId) {
    where.employeeId = filters.employeeId;
  }

  if (filters.status) {
    where.status = filters.status;
  }

  if (filters.year) {
    const yearStart = new Date(filters.year, 0, 1);
    const yearEnd = new Date(filters.year, 11, 31, 23, 59, 59);
    where.startDate = { gte: yearStart, lte: yearEnd };
  }

  const [items, total] = await Promise.all([
    prisma.leaveRequest.findMany({
      where,
      include: {
        leaveType: true,
        employee: {
          include: {
            user: { select: { id: true, name: true, email: true } },
            department: { select: { name: true } },
          },
        },
        reviewedBy: {
          select: { name: true, email: true },
        },
      },
      orderBy: { createdAt: "desc" },
      skip,
      take: pageSize,
    }),
    prisma.leaveRequest.count({ where }),
  ]);

  return {
    items,
    total,
    page,
    pageSize,
    totalPages: Math.ceil(total / pageSize),
  };
}

/**
 * Returns approved team leave requests for a given month calendar view.
 */
export async function getTeamLeaveCalendar(
  managerActor: LeaveActor,
  month: number,
  year: number
) {
  const startOfMonth = new Date(year, month - 1, 1);
  const endOfMonth = new Date(year, month, 0, 23, 59, 59);

  let whereEmployee: Prisma.EmployeeWhereInput = {};

  if (managerActor.role === Role.MANAGER) {
    const managerEmp = await prisma.employee.findUnique({
      where: { userId: managerActor.id },
      select: { id: true },
    });
    if (!managerEmp) return [];
    whereEmployee = {
      OR: [{ id: managerEmp.id }, { managerId: managerEmp.id }],
    };
  }

  return prisma.leaveRequest.findMany({
    where: {
      status: LeaveRequestStatus.APPROVED,
      employee: whereEmployee,
      startDate: { lte: endOfMonth },
      endDate: { gte: startOfMonth },
    },
    include: {
      leaveType: true,
      employee: {
        include: {
          user: { select: { name: true, email: true } },
          department: { select: { name: true } },
        },
      },
    },
    orderBy: { startDate: "asc" },
  });
}

/**
 * Retrieves leave balances and usage summary for an employee.
 */
export async function getLeaveSummary(actor: LeaveActor, employeeId?: string, year?: number) {
  const targetYear = year || new Date().getFullYear();

  let targetEmployeeId = employeeId;
  if (!targetEmployeeId || actor.role === Role.EMPLOYEE) {
    const emp = await prisma.employee.findUnique({
      where: { userId: actor.id },
      select: { id: true },
    });
    if (!emp) throw new Error("Employee profile not found");
    targetEmployeeId = emp.id;
  } else {
    const allowed = await canAccessEmployee(actor, targetEmployeeId);
    if (!allowed) throw new Error("Cannot access leave summary for this employee");
  }

  await ensureBalances(targetEmployeeId, targetYear);

  const balances = await prisma.leaveBalance.findMany({
    where: {
      employeeId: targetEmployeeId,
      year: targetYear,
    },
    include: {
      leaveType: true,
    },
    orderBy: { leaveType: { name: "asc" } },
  });

  const pendingRequests = await prisma.leaveRequest.findMany({
    where: {
      employeeId: targetEmployeeId,
      status: LeaveRequestStatus.PENDING,
      startDate: {
        gte: new Date(targetYear, 0, 1),
        lte: new Date(targetYear, 11, 31, 23, 59, 59),
      },
    },
    select: { days: true },
  });

  const totalPendingDays = pendingRequests.reduce(
    (acc, curr) => acc + curr.days.toNumber(),
    0
  );

  return {
    year: targetYear,
    balances: balances.map((b) => ({
      id: b.id,
      leaveTypeName: b.leaveType.name,
      entitledDays: b.entitledDays.toNumber(),
      usedDays: b.usedDays.toNumber(),
      remainingDays: b.entitledDays.toNumber() - b.usedDays.toNumber(),
      halfDaySupported: b.leaveType.halfDaySupported,
    })),
    totalPendingDays,
  };
}

/**
 * Bulk decision processing with per-item isolation.
 */
export async function decideManyLeaveRequests(
  actor: LeaveActor,
  ids: string[],
  decision: "APPROVED" | "REJECTED",
  comment?: string | null
) {
  const results = [];
  for (const id of ids) {
    try {
      const res = await decideLeaveRequest(actor, id, decision, comment);
      results.push({ id, success: true, status: res.status });
    } catch (error: unknown) {
      results.push({
        id,
        success: false,
        error: error instanceof Error ? error.message : "Error",
      });
    }
  }
  return results;
}
