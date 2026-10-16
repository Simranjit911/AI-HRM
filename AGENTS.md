<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Application & Development Rules

## 1. Project Overview & Tech Stack
- **Framework**: Next.js 16 (App Router, Turbopack) & React 19
- **Language**: TypeScript (`tsc --noEmit` clean)
- **Database & ORM**: PostgreSQL (Neon) with Prisma ORM (`prisma/schema.prisma`)
- **Styling & Components**: TailwindCSS v4, shadcn/ui, Lucide Icons, Sonner (toasts)
- **Object Storage**: AWS S3 / MinIO via `@aws-sdk/client-s3` and `@aws-sdk/s3-request-presigner`
- **Testing**: Vitest (`bun x vitest run` / `npm test`)
package manager  - use bun

---

## 2. State Management Architecture

1. **Server State (Source of Truth)**:
   - Database entities (Employees, Departments, Leave Requests, Attendance, Documents, Notifications) are fetched directly on the server via React Server Components (RSC) and service functions.
   - Initial page loads are fast, secure, and SEO-friendly without client-side fetching watermarks.

2. **Client State (Locally Scoped UI Only)**:
   - Component-level interactions (modal open/close, tab selection, drawer state, unsaved form inputs, temporary submit states) use standard local React hooks (`useState`, `useTransition`, `useOptimistic`).
   - Root providers ([components/providers.tsx](file:///d:/work/study/ai-hr-management-app/components/providers.tsx)) are reserved exclusively for app-wide UI utilities like `ThemeProvider` and `Toaster`.

3. **Persistent & Navigation State (URL Search Params)**:
   - Search queries, status filters, department filters, pagination page/pageSize, and calendar months are stored in the URL search parameters (`useSearchParams`, `useRouter`, `usePathname`).
   - This ensures full browser history support, shareable links, and persistent state across page reloads.

4. **Mutations & Cache Invalidation**:
   - Write operations execute through Server Actions returning a type-safe `ActionResult<T>`.
   - On mutation success, the server revalidates data using `revalidatePath(...)` and client components refresh active server props using `router.refresh()`.

---

## 3. Authentication & Account Lifecycle

1. **Invite-Only Registration**:
   - Registration is strictly invite-only for both Managers and Employees.
   - There is **no public registration page**.
   - User role (`SYSTEM_ADMIN`, `MANAGER`, `EMPLOYEE`) always comes from the verified database `Invite` record, **never from client input**.
2. **Session Security**:
   - Authentication sessions are managed via NextAuth with JWT.
   - Sensitive operations re-verify user status and roles directly against PostgreSQL.

---

## 4. Authorization & RBAC Rules

1. **Pure RBAC Definitions**:
   - `lib/authorization/rbac.ts` contains pure permission and role mapping logic.
2. **Data-Driven Access Checks (`lib/authorization/access.ts`)**:
   - `canAccessEmployee(user, targetUserId)` enforces database-backed team hierarchy checks:
     - **Self-access**: Allowed for own profile and personal records.
     - **SYSTEM_ADMIN**: Allowed access to all employee records.
     - **MANAGER**: Allowed access **only to direct reports** (checked via manager chain in database).
     - **EMPLOYEE**: Denied access to any other employee's data.
3. **Server-Side Enforcement**:
   - Never rely on UI button hiding or disabled states for authorization. Every service function and Server Action MUST independently enforce permissions.

---

## 5. Module Business Rules & Concurrency Safeguards

### Module 1 — Departments & Employees
- **Department Deletion**: Blocked if any employees are currently assigned to the department.
- **Role Assignments (`assignRole`)**:
  - Only `EMPLOYEE ↔ MANAGER` transitions are permitted.
  - Self-role changes are strictly forbidden.
  - Guarded within an atomic transaction preventing leaving zero active `SYSTEM_ADMIN` users.
  - Role transitions are recorded in the `AuditLog` with `{ changes: { from, to } }`.
- **Manager Assignment (`setManager`)**:
  - Manager must be active and have role `MANAGER` or `SYSTEM_ADMIN`.
  - Rejects self-management and walks the manager chain to detect and prevent cycles.
- **Deactivation (`deactivateEmployee`)**:
  - Prevents self-deactivation and deactivation of the last active system administrator.
  - Updates `User` and `Employee` records atomically.

### Module 2 — Leave Management
- **Entitlements & Working Days**:
  - Balances are provisioned lazily for the current year (`ensureBalances`).
  - Days are calculated via active work schedule, excluding non-working days and configured holidays (`calculateLeaveDays`). Frozen on the request at submission.
- **Decision Concurrency Safeguard**:
  - Approvals/rejections use a conditional update (`WHERE id = ? AND status = 'PENDING'`). Conflicting decisions return `ALREADY_DECIDED`.
  - On approval, leave balance is deducted via a guarded atomic query (`WHERE remainingDays >= days`). If deduction fails, the entire transaction rolls back.
- **Cancellations**:
  - Cancelling an approved leave request restores the deducted days back to the employee's balance.

### Module 3 — Attendance & Time Tracking
- **Authoritative Timestamps**:
  - Only server-generated timestamps are accepted; client clocks are never trusted.
  - Dates are resolved strictly using `ORG_TIMEZONE` (e.g. `Asia/Kolkata`).
- **Duplicate Check-in Guard**:
  - Duplicate check-ins for the same employee and date are rejected by the service and blocked at database level via the partial unique index:
    `AttendanceRecord_employee_date_original_uq` on `(employeeId, date) WHERE source = 'ORIGINAL'`.
- **Append-Only Event Ledger**:
  - Check-in, check-out, and break transitions append immutable `AttendanceEvent` records.
- **Corrections**:
  - Approving an attendance correction creates a new `CORRECTED` record linked via `linkedRecordId`, preserving the original `ORIGINAL` record intact.

### Module 4 — Documents & Storage
- **File Validation**:
  - Allowed types: PDF, DOCX, TXT.
  - 20 MB maximum file size.
  - Verified by MIME type and binary magic-byte inspection (not just file extension).
  - SHA-256 checksum calculated and stored.
- **Object Storage**:
  - Stored in private S3 bucket (or MinIO with path-style addressing).
  - Download URLs are presigned with a short 60-second expiration.
  - If database metadata creation fails, orphaned S3 objects are automatically cleaned up.
- **Access Visibility**:
  - `ALL_EMPLOYEES`: active employees.
  - `MANAGERS_ADMINS`: managers and system admins.
  - `RESTRICTED`: explicitly authorized users or system admins.

### Module 5 — Announcements & Notifications
- **Audience Scoping**: Announcements filter by `ALL_EMPLOYEES` or specific `DEPARTMENT`.
- **Deduplicated Notifications**:
  - Notifications are insert-only and use unique `dedupeKey`.
  - Duplicate attempts (Prisma `P2002`) are handled idempotently.
- **Read State**:
  - `AnnouncementRead` uses a unique composite key `(announcementId, userId)` ensuring idempotent reads.

### Module 6 — Dashboards
- **Role-Segmented Dashboards**:
  - `EmployeeDashboard`: Personal attendance check-in/out widget, leave balances, recent requests, announcements, and notifications.
  - `ManagerDashboard`: Direct reports headcount, pending approvals queue, today's team attendance, team calendar.
  - `AdminDashboard`: Organization-wide headcount, department breakdowns, pending leave counts, system quick links.
- Data is fetched server-side per role to ensure minimal overhead and zero security leakage.

---

## 6. Service & Mutation Conventions

1. **Standardized Action Result**:
   - All server mutations must return `ActionResult<T>` from `lib/action-result.ts`:
     ```ts
     type ActionResult<T> =
       | { success: true; data: T }
       | { success: false; error: { code: string; message: string; details?: unknown } };
     ```
2. **Safe Error Handling**:
   - Catch internal exceptions in the service layer, log them securely on the server, and return friendly, sanitized error messages.
   - Never expose raw database constraint strings, stack traces, or credentials to client components.

---

## 7. Testing & Quality Standards

- Run all unit and integration tests with:
  ```bash
  bun x vitest run
  ```
- All new features and bug fixes must include corresponding tests under `tests/`.
- Concurrency, authorization boundaries, and database transaction guarantees must be validated with tests.
- Maintain clean TypeScript compilation (`bun x tsc --noEmit`) and ESLint compliance (`bun run lint`).
- **Git Safety Rule**: Do **not** run `git commit` or `git push` without explicit instruction from the user.

