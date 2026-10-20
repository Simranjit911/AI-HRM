import crypto from "crypto"
import { Prisma, Role } from "@prisma/client"
import { prisma } from "@/lib/prisma"
import { env } from "@/lib/env"
import { hashPassword } from "@/lib/auth/password"
import { sendMail } from "@/lib/mail/mailer"
import { recordAudit } from "./audit-service"
import { hashToken } from "./token-service"
import { ROLE_LABELS } from "@/lib/authorization/rbac"

export interface Actor {
  id: string
  email: string
  name: string
  role: Role
}

export interface CreateInviteInput {
  email: string
  name: string
  role?: Role
  departmentId?: string | null
  actor: Actor
}

export async function createInvite(input: CreateInviteInput) {
  const { actor } = input
  const email = input.email.trim().toLowerCase()
  const name = input.name.trim()

  // If invited by MANAGER, force role to EMPLOYEE
  let assignedRole = input.role ?? Role.EMPLOYEE
  if (actor.role === Role.MANAGER) {
    assignedRole = Role.EMPLOYEE
  }

  // 1. Check if user already exists
  const existingUser = await prisma.user.findUnique({
    where: { email },
  })
  if (existingUser) {
    throw new Error("A user with this email address already exists")
  }

  // 2. Check for active pending invite
  const existingInvite = await prisma.invite.findFirst({
    where: {
      email,
      acceptedAt: null,
      expiresAt: { gt: new Date() },
    },
  })
  if (existingInvite) {
    throw new Error("An invitation has already been sent to this email")
  }

  // 3. Generate token
  const rawToken = crypto.randomBytes(32).toString("hex")
  const tokenHash = hashToken(rawToken)
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) // 7 days

  const invite = await prisma.invite.create({
    data: {
      email,
      name,
      role: assignedRole,
      departmentId: input.departmentId ?? null,
      tokenHash,
      invitedById: actor.id,
      expiresAt,
    },
    include: {
      department: true,
    },
  })

  const inviteUrl = `${env.APP_URL}/invite/accept?token=${rawToken}`

  // 4. Send email
  await sendMail({
    to: email,
    subject: `You're invited to HR Portal`,
    text: `Hello ${name},\n\nYou have been invited to join HR Portal as ${ROLE_LABELS[assignedRole]}.\n\nUse the link below to accept your invitation and set up your password:\n${inviteUrl}\n\nThis invitation expires in 7 days.\n\nIf you were not expecting this invitation, you can ignore this email.`,
  })

  // 5. Audit log
  await recordAudit({
    actorUserId: actor.id,
    action: "invite.created",
    resourceType: "Invite",
    resourceId: invite.id,
    changes: { email, role: assignedRole, departmentId: input.departmentId },
  })

  return { invite, inviteUrl }
}

export async function listInvites(actor: Actor) {
  const where =
    actor.role === Role.SYSTEM_ADMIN ? {} : { invitedById: actor.id }

  return prisma.invite.findMany({
    where,
    include: {
      department: true,
      invitedBy: {
        select: {
          id: true,
          name: true,
          email: true,
        },
      },
    },
    orderBy: { createdAt: "desc" },
  })
}

export async function revokeInvite(inviteId: string, actor: Actor) {
  const invite = await prisma.invite.findUnique({
    where: { id: inviteId },
  })

  if (!invite) {
    throw new Error("Invite not found")
  }

  if (actor.role !== Role.SYSTEM_ADMIN && invite.invitedById !== actor.id) {
    throw new Error("You do not have permission to revoke this invite")
  }

  await prisma.invite.delete({
    where: { id: inviteId },
  })

  await recordAudit({
    actorUserId: actor.id,
    action: "invite.revoked",
    resourceType: "Invite",
    resourceId: inviteId,
    changes: { email: invite.email },
  })

  return { success: true }
}

export async function getInviteByToken(rawToken: string) {
  const tokenHash = hashToken(rawToken)

  const invite = await prisma.invite.findUnique({
    where: { tokenHash },
    include: {
      department: true,
    },
  })

  if (!invite) {
    return { valid: false, reason: "Invite not found" as const, invite: null }
  }

  if (invite.acceptedAt !== null) {
    return {
      valid: false,
      reason: "Invite has already been accepted" as const,
      invite: null,
    }
  }

  if (invite.expiresAt < new Date()) {
    return { valid: false, reason: "Invite has expired" as const, invite: null }
  }

  return { valid: true, reason: null, invite }
}

async function generateNextEmployeeCode(
  tx: Prisma.TransactionClient
): Promise<string> {
  const count = await tx.employee.count()
  let candidateNum = count + 1
  let code = `EMP-${candidateNum.toString().padStart(4, "0")}`

  while (await tx.employee.findUnique({ where: { employeeCode: code } })) {
    candidateNum += 1
    code = `EMP-${candidateNum.toString().padStart(4, "0")}`
  }

  return code
}

export async function acceptInvite(params: {
  token: string
  password: string
}) {
  const tokenHash = hashToken(params.token)

  // Compute password hash before acquiring database transaction lock
  const passwordHash = await hashPassword(params.password)

  return prisma.$transaction(
    async (tx) => {
      const invite = await tx.invite.findUnique({
        where: { tokenHash },
        include: {
          invitedBy: {
            include: {
              employee: true,
            },
          },
        },
      })

      if (!invite) {
        throw new Error("Invalid invite token")
      }

      if (invite.acceptedAt !== null) {
        throw new Error("This invitation has already been accepted")
      }

      if (invite.expiresAt < new Date()) {
        throw new Error("This invitation has expired")
      }

      // Check if user exists
      const existing = await tx.user.findUnique({
        where: { email: invite.email },
      })
      if (existing) {
        throw new Error("A user with this email address already exists")
      }

      // 1. Create User with role from the Invite record
      const user = await tx.user.create({
        data: {
          email: invite.email,
          name: invite.name,
          passwordHash,
          role: invite.role,
          emailVerified: new Date(),
          isActive: true,
        },
      })

      // 2. Determine reporting manager if inviter is a manager
      let managerId: string | null = null
      if (
        invite.invitedBy?.role === Role.MANAGER &&
        invite.invitedBy.employee
      ) {
        managerId = invite.invitedBy.employee.id
      }

      const employeeCode = await generateNextEmployeeCode(tx)

      // 3. Create Employee record
      const employee = await tx.employee.create({
        data: {
          userId: user.id,
          employeeCode,
          departmentId: invite.departmentId,
          managerId,
          designation:
            invite.role === Role.SYSTEM_ADMIN
              ? "System Administrator"
              : "Employee",
          joinedAt: new Date(),
        },
      })

      // 4. Mark invite as accepted
      await tx.invite.update({
        where: { id: invite.id },
        data: { acceptedAt: new Date() },
      })

      // 5. Audit
      await recordAudit(
        {
          actorUserId: user.id,
          action: "invite.accepted",
          resourceType: "Invite",
          resourceId: invite.id,
          changes: { userId: user.id, role: user.role },
        },
        tx
      )

      await recordAudit(
        {
          actorUserId: user.id,
          action: "user.created",
          resourceType: "User",
          resourceId: user.id,
          changes: { role: user.role, email: user.email },
        },
        tx
      )

      return { user, employee }
    },
    {
      maxWait: 15000,
      timeout: 30000,
    }
  )
}
