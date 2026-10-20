import {
  HalfDay,
  LeaveRequestStatus,
  NotificationType,
  Prisma,
  Role,
} from "@prisma/client"
import { prisma } from "@/lib/prisma"
import { recordAudit } from "./audit-service"
import { notify } from "./notification-service"
import { canAccessEmployee } from "@/lib/authorization/access"

export interface LeaveActor {
  id: string
  role: Role
  name?: string
  email?: string
}

export interface CreateLeaveInput {
  employeeId?: string
  leaveTypeId: string
  startDate: Date | string
  endDate: Date | string
  halfDay?: HalfDay
  reason?: string | null
  attachmentDocumentId?: string | null
}

export interface ListLeaveFilters {
  status?: LeaveRequestStatus
  employeeId?: string
  search?: string
  year?: number
  startDate?: Date
  endDate?: Date
  page?: number
  pageSize?: number
}

/**
 * Ensures leave balance records are provisioned lazily for an employee for the given year.
 */
export async function ensureBalances(
  employeeId: string,
  year: number,
  tx?: Prisma.TransactionClient
) {
  const db = tx ?? prisma
  const leaveTypes = await db.leaveType.findMany({
    where: { isActive: true },
  })

  if (leaveTypes.length === 0) {
    return []
  }

  let balances = await db.leaveBalance.findMany({
    where: { employeeId, year },
    include: { leaveType: true },
  })

  const existingTypeIds = new Set(balances.map((b) => b.leaveTypeId))
  const missingTypes = leaveTypes.filter((lt) => !existingTypeIds.has(lt.id))

  if (missingTypes.length > 0) {
    await db.leaveBalance.createMany({
      data: missingTypes.map((lt) => ({
        employeeId,
        leaveTypeId: lt.id,
        year,
        entitledDays: lt.defaultDaysPerYear,
        usedDays: new Prisma.Decimal(0.0),
      })),
      skipDuplicates: true,
    })

    balances = await db.leaveBalance.findMany({
      where: { employeeId, year },
      include: { leaveType: true },
    })
  }

  return balances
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
    return 0.5
  }

  const [schedule, holidays] = await Promise.all([
    prisma.workSchedule.findFirst({
      where: { isActive: true },
    }),
    prisma.holiday.findMany(),
  ])

  const workingDays = schedule?.workingDays || [1, 2, 3, 4, 5] // Default Mon-Fri

  let count = 0
  const cur = new Date(startDate)
  cur.setHours(0, 0, 0, 0)

  const end = new Date(endDate)
  end.setHours(0, 0, 0, 0)

  while (cur <= end) {
    // getDay(): 0 is Sunday, 1 is Monday ... 6 is Saturday
    const isoDay = cur.getDay() === 0 ? 7 : cur.getDay()

    if (workingDays.includes(isoDay)) {
      // Check if current date is a holiday
      const curYear = cur.getFullYear()
      const curMonth = cur.getMonth()
      const curDate = cur.getDate()

      const isHoliday = holidays.some((h) => {
        const hDate = new Date(h.date)
        if (h.isRecurringYearly) {
          return hDate.getMonth() === curMonth && hDate.getDate() === curDate
        }
        return (
          hDate.getFullYear() === curYear &&
          hDate.getMonth() === curMonth &&
          hDate.getDate() === curDate
        )
      })

      if (!isHoliday) {
        count += 1.0
      }
    }

    cur.setDate(cur.getDate() + 1)
  }

  return count
}

/**
 * Submits a new leave request with schedule validation and balance verification.
 */
export async function createLeaveRequest(
  actor: LeaveActor,
  input: CreateLeaveInput
) {
  const start = new Date(input.startDate)
  start.setHours(0, 0, 0, 0)

  const end = new Date(input.endDate)
  end.setHours(0, 0, 0, 0)

  if (end < start) {
    throw new Error("End date cannot be earlier than start date")
  }

  // Determine target employee (single lookup for the acting user)
  const lookupByUserId = !input.employeeId || actor.role !== Role.SYSTEM_ADMIN
  const employee = await prisma.employee.findUnique({
    where: lookupByUserId ? { userId: actor.id } : { id: input.employeeId },
    include: {
      user: true,
      manager: {
        include: { user: true },
      },
    },
  })

  if (!employee) {
    throw new Error(
      lookupByUserId
        ? "Active employee profile not found for user"
        : "Employee not found"
    )
  }

  const employeeId = employee.id

  let leaveType = await prisma.leaveType.findUnique({
    where: { id: input.leaveTypeId },
  })

  if (!leaveType || !leaveType.isActive) {
    // Fallback: check if the provided identifier is a LeaveBalance ID
    const balance = await prisma.leaveBalance.findUnique({
      where: { id: input.leaveTypeId },
      include: { leaveType: true },
    })
    if (balance?.leaveType && balance.leaveType.isActive) {
      leaveType = balance.leaveType
    } else {
      // Fallback: case-insensitive match on leave category name
      leaveType = await prisma.leaveType.findFirst({
        where: {
          isActive: true,
          OR: [
            { name: { equals: input.leaveTypeId.trim(), mode: "insensitive" } },
            {
              name: { contains: input.leaveTypeId.trim(), mode: "insensitive" },
            },
          ],
        },
      })
    }
  }

  if (!leaveType || !leaveType.isActive) {
    throw new Error("This leave type is not available")
  }

  const halfDay = input.halfDay ?? HalfDay.NONE
  if (halfDay !== HalfDay.NONE) {
    if (!leaveType.halfDaySupported) {
      throw new Error("Half-day leave is not available for this leave type")
    }
    if (start.getTime() !== end.getTime()) {
      throw new Error("Half-day leave requests must be for a single date")
    }
  }

  if (leaveType.requiresNote && (!input.reason || !input.reason.trim())) {
    throw new Error("Enter a reason for this leave request")
  }

  // Check overlapping requests (PENDING or APPROVED)
  const overlapping = await prisma.leaveRequest.findFirst({
    where: {
      employeeId,
      status: { in: [LeaveRequestStatus.PENDING, LeaveRequestStatus.APPROVED] },
      startDate: { lte: end },
      endDate: { gte: start },
    },
  })

  if (overlapping) {
    throw new Error(
      "You already have a leave request that overlaps these dates"
    )
  }

  const requestYear = start.getFullYear()
  await ensureBalances(employeeId, requestYear)

  const calculatedDays = await calculateLeaveDays(start, end, halfDay)
  if (calculatedDays <= 0) {
    throw new Error("The selected date range contains no working days")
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
  })

  if (!balance) {
    throw new Error("Could not find or initialize leave balance for this year")
  }

  const entitled = balance.entitledDays.toNumber()
  const used = balance.usedDays.toNumber()
  const isUnpaid = leaveType.defaultDaysPerYear.toNumber() === 0

  if (!isUnpaid && used + calculatedDays > entitled) {
    const remaining = (entitled - used).toFixed(1)
    throw new Error(
      `Insufficient leave balance. Requested ${calculatedDays} days, but only ${remaining} days remain in your balance.`
    )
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
  })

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
  })

  // Notify manager if assigned
  if (employee.manager?.user?.id) {
    await notify({
      recipientUserId: employee.manager.user.id,
      type: NotificationType.LEAVE_APPLIED,
      title: "New Leave Application",
      body: `${employee.user.name} applied for ${calculatedDays} day(s) of ${leaveType.name}.`,
      linkUrl: "/leaves/approvals",
      actorUserId: actor.id,
      resourceType: "LeaveRequest",
      resourceId: request.id,
      dedupeKey: `leave_apply_${request.id}`,
    })
  }

  return request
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
    })

    if (!request) {
      throw new Error("Leave request not found")
    }

    if (request.status !== LeaveRequestStatus.PENDING) {
      throw new Error(
        "This leave request has already been reviewed or cancelled"
      )
    }

    // Authorization: actor must be manager of the employee or SYSTEM_ADMIN
    const isAdmin = actor.role === Role.SYSTEM_ADMIN
    let isManager = false
    if (actor.role === Role.MANAGER) {
      const managerEmp = await tx.employee.findUnique({
        where: { userId: actor.id },
        select: { id: true },
      })
      isManager = !!(managerEmp && request.employee.managerId === managerEmp.id)
    }

    if (!isAdmin && !isManager) {
      throw new Error("You do not have permission to review this leave request")
    }

    const requestYear = request.startDate.getFullYear()
    const daysToDeduct = request.days.toNumber()
    const isUnpaid = request.leaveType.defaultDaysPerYear.toNumber() === 0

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
      })

      if (!balance) {
        throw new Error(
          "Leave balance record not found for this employee and year"
        )
      }

      if (
        !isUnpaid &&
        balance.usedDays.toNumber() + daysToDeduct >
          balance.entitledDays.toNumber()
      ) {
        throw new Error(
          "This employee does not have enough leave balance for this request"
        )
      }

      // Atomic balance deduction
      await tx.leaveBalance.update({
        where: { id: balance.id },
        data: {
          usedDays: { increment: request.days },
        },
      })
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
    })

    if (updateResult.count === 0) {
      throw new Error(
        "This leave request was already decided. Refresh and try again"
      )
    }

    await recordAudit(
      {
        actorUserId: actor.id,
        action:
          decision === LeaveRequestStatus.APPROVED
            ? "leave.approve"
            : "leave.reject",
        resourceType: "LeaveRequest",
        resourceId: id,
        changes: {
          status: { from: LeaveRequestStatus.PENDING, to: decision },
          comment,
        },
      },
      tx
    )

    // Notify employee
    await notify(
      {
        recipientUserId: request.employee.userId,
        type: NotificationType.LEAVE_DECISION,
        title: `Leave Request ${decision === LeaveRequestStatus.APPROVED ? "Approved" : "Rejected"}`,
        body: `Your request for ${request.days} day(s) of ${request.leaveType.name} was ${decision.toLowerCase()}.`,
        linkUrl: "/leaves",
        actorUserId: actor.id,
        resourceType: "LeaveRequest",
        resourceId: id,
        dedupeKey: `leave_decide_${id}_${decision}`,
      },
      tx
    )

    return { success: true, status: decision }
  })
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
    })

    if (!request) {
      throw new Error("Leave request not found")
    }

    if (request.status === LeaveRequestStatus.CANCELLED) {
      throw new Error("Leave request is already cancelled")
    }

    // Authorization: Requester or SYSTEM_ADMIN
    const isOwner = request.employee.userId === actor.id
    const isAdmin = actor.role === Role.SYSTEM_ADMIN

    if (!isOwner && !isAdmin) {
      throw new Error("You do not have permission to cancel this leave request")
    }

    // If already approved, restore deducted days
    if (request.status === LeaveRequestStatus.APPROVED) {
      const requestYear = request.startDate.getFullYear()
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
      })
    }

    const updated = await tx.leaveRequest.update({
      where: { id },
      data: {
        status: LeaveRequestStatus.CANCELLED,
      },
    })

    await recordAudit(
      {
        actorUserId: actor.id,
        action: "leave.cancelled",
        resourceType: "LeaveRequest",
        resourceId: id,
        changes: {
          previousStatus: request.status,
          newStatus: LeaveRequestStatus.CANCELLED,
        },
      },
      tx
    )

    return updated
  })
}

/**
 * Lists leave requests with role-based scoping and filters.
 */
export async function listLeaveRequests(
  actor: LeaveActor,
  filters: ListLeaveFilters = {}
) {
  const page = Math.max(1, filters.page ?? 1)
  const pageSize = Math.min(100, Math.max(1, filters.pageSize ?? 20))
  const skip = (page - 1) * pageSize

  const where: Prisma.LeaveRequestWhereInput = {}

  // Role scoping
  if (actor.role === Role.EMPLOYEE) {
    where.employee = { userId: actor.id }
  } else if (actor.role === Role.MANAGER) {
    if (filters.employeeId) {
      // Check if employee is in team or self
      const managerEmp = await prisma.employee.findUnique({
        where: { userId: actor.id },
        select: { id: true },
      })
      if (!managerEmp)
        return { items: [], total: 0, page, pageSize, totalPages: 0 }

      const allowed = await canAccessEmployee(actor, filters.employeeId)
      if (!allowed)
        throw new Error("Cannot access leave requests for this employee")
      where.employeeId = filters.employeeId
    } else {
      where.OR = [
        { employee: { userId: actor.id } },
        { employee: { manager: { userId: actor.id } } },
      ]
    }
  } else if (filters.employeeId) {
    where.employeeId = filters.employeeId
  }

  if (filters.status) {
    where.status = filters.status
  }

  const search = filters.search?.trim()
  if (search) {
    const existingEmployeeFilter =
      where.employee &&
      typeof where.employee === "object" &&
      !("is" in where.employee)
        ? (where.employee as Prisma.EmployeeWhereInput)
        : {}
    where.employee = {
      AND: [
        existingEmployeeFilter,
        {
          OR: [
            { employeeCode: { contains: search, mode: "insensitive" } },
            { user: { name: { contains: search, mode: "insensitive" } } },
            { user: { email: { contains: search, mode: "insensitive" } } },
          ],
        },
      ],
    }
  }

  if (filters.year) {
    const yearStart = new Date(filters.year, 0, 1)
    const yearEnd = new Date(filters.year, 11, 31, 23, 59, 59)
    where.startDate = { gte: yearStart, lte: yearEnd }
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
  ])

  return {
    items,
    total,
    page,
    pageSize,
    totalPages: Math.ceil(total / pageSize),
  }
}

/**
 * Returns approved and pending team leave requests for a given month calendar view.
 * Pending entries are provisional and must never be treated as confirmed staffing events.
 */
export async function getTeamLeaveCalendar(
  managerActor: LeaveActor,
  month: number,
  year: number
) {
  const startOfMonth = new Date(year, month - 1, 1)
  const endOfMonth = new Date(year, month, 0, 23, 59, 59)

  const whereEmployee: Prisma.EmployeeWhereInput =
    managerActor.role === Role.MANAGER
      ? {
          OR: [
            { userId: managerActor.id },
            { manager: { userId: managerActor.id } },
          ],
        }
      : {}

  return prisma.leaveRequest.findMany({
    where: {
      status: { in: [LeaveRequestStatus.APPROVED, LeaveRequestStatus.PENDING] },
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
  })
}

/**
 * Resolves pending leave requests visible to the actor by employee name, email, or employee code.
 * Used to obtain exact leave-request IDs before initiating a decision confirmation.
 */
export async function findPendingLeaveRequests(
  actor: LeaveActor,
  employeeQuery: string
) {
  const query = employeeQuery.trim()
  const searchFilter: Prisma.EmployeeWhereInput = {
    OR: [
      { employeeCode: { equals: query, mode: "insensitive" } },
      { user: { name: { contains: query, mode: "insensitive" } } },
      { user: { email: { contains: query, mode: "insensitive" } } },
    ],
  }

  let scopeFilter: Prisma.EmployeeWhereInput = {}
  if (actor.role === Role.EMPLOYEE) {
    scopeFilter = { userId: actor.id }
  } else if (actor.role === Role.MANAGER) {
    scopeFilter = {
      OR: [{ userId: actor.id }, { manager: { userId: actor.id } }],
    }
  }

  const requests = await prisma.leaveRequest.findMany({
    where: {
      status: LeaveRequestStatus.PENDING,
      employee: { AND: [searchFilter, scopeFilter] },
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
    orderBy: { createdAt: "desc" },
    take: 20,
  })

  return requests.map((r) => ({
    leaveRequestId: r.id,
    employeeName: r.employee.user.name,
    employeeCode: r.employee.employeeCode,
    department: r.employee.department?.name ?? null,
    leaveType: r.leaveType.name,
    startDate: r.startDate.toISOString().split("T")[0],
    endDate: r.endDate.toISOString().split("T")[0],
    days: r.days.toNumber(),
    status: r.status,
  }))
}

/**
 * Retrieves leave balances and usage summary for an employee.
 */
export async function getLeaveSummary(
  actor: LeaveActor,
  employeeId?: string,
  year?: number
) {
  const targetYear = year || new Date().getFullYear()

  let targetEmployeeId = employeeId
  if (!targetEmployeeId || actor.role === Role.EMPLOYEE) {
    const emp = await prisma.employee.findUnique({
      where: { userId: actor.id },
      select: { id: true },
    })
    if (!emp) {
      if (actor.role === Role.SYSTEM_ADMIN || actor.role === Role.MANAGER) {
        return {
          year: targetYear,
          balances: [],
          totalPendingDays: 0,
        }
      }
      throw new Error("Employee profile not found")
    }
    targetEmployeeId = emp.id
  } else {
    const allowed = await canAccessEmployee(actor, targetEmployeeId)
    if (!allowed)
      throw new Error("Cannot access leave summary for this employee")
  }

  await ensureBalances(targetEmployeeId, targetYear)

  const [balances, pendingRequests] = await Promise.all([
    prisma.leaveBalance.findMany({
      where: {
        employeeId: targetEmployeeId,
        year: targetYear,
      },
      include: {
        leaveType: true,
      },
      orderBy: { leaveType: { name: "asc" } },
    }),
    prisma.leaveRequest.findMany({
      where: {
        employeeId: targetEmployeeId,
        status: LeaveRequestStatus.PENDING,
        startDate: {
          gte: new Date(targetYear, 0, 1),
          lte: new Date(targetYear, 11, 31, 23, 59, 59),
        },
      },
      select: { days: true },
    }),
  ])

  const totalPendingDays = pendingRequests.reduce(
    (acc, curr) => acc + curr.days.toNumber(),
    0
  )

  return {
    year: targetYear,
    balances: balances.map((b) => ({
      id: b.id,
      leaveTypeId: b.leaveTypeId,
      leaveTypeName: b.leaveType.name,
      entitledDays: b.entitledDays.toNumber(),
      usedDays: b.usedDays.toNumber(),
      remainingDays: b.entitledDays.toNumber() - b.usedDays.toNumber(),
      halfDaySupported: b.leaveType.halfDaySupported,
    })),
    totalPendingDays,
  }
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
  const results = []
  for (const id of ids) {
    try {
      const res = await decideLeaveRequest(actor, id, decision, comment)
      results.push({ id, success: true, status: res.status })
    } catch (error: unknown) {
      results.push({
        id,
        success: false,
        error: error instanceof Error ? error.message : "Error",
      })
    }
  }
  return results
}
