# AI-Powered HR Management System

<p align="center">
  <strong>Enterprise-grade full-stack HR portal with a role-scoped conversational AI agent and permission-aware RAG over company policy documents.</strong>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Next.js-16.4-000000?style=flat-square&logo=nextdotjs" alt="Next.js 16" />
  <img src="https://img.shields.io/badge/React-19.3-61DAFB?style=flat-square&logo=react&logoColor=black" alt="React 19" />
  <img src="https://img.shields.io/badge/TypeScript-5-3178C6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Prisma-7.10-2D3748?style=flat-square&logo=prisma" alt="Prisma 7" />
  <img src="https://img.shields.io/badge/PostgreSQL-Neon-336791?style=flat-square&logo=postgresql&logoColor=white" alt="PostgreSQL" />
  <img src="https://img.shields.io/badge/LangChain.js-1.5-1C3C3C?style=flat-square" alt="LangChain.js" />
  <img src="https://img.shields.io/badge/Pinecone-9.0-000000?style=flat-square" alt="Pinecone" />
  <img src="https://img.shields.io/badge/Tailwind_CSS-v4-38B2AC?style=flat-square&logo=tailwind-css&logoColor=white" alt="Tailwind CSS v4" />
  <img src="https://img.shields.io/badge/Vitest-5.0-6E9F18?style=flat-square&logo=vitest&logoColor=white" alt="Vitest" />
  <a href="./LICENSE"><img src="https://img.shields.io/badge/License-MIT-blue.svg?style=flat-square" alt="MIT License" /></a>
</p>

<p align="center">
  <a href="#screenshots">Screenshots</a> •
  <a href="#key-features">Features</a> •
  <a href="#engineering-highlights">Engineering Highlights</a> •
  <a href="#architecture">Architecture</a> •
  <a href="#tech-stack">Tech Stack</a> •
  <a href="#getting-started">Getting Started</a>
</p>

---

![Administrator Dashboard](docs/screenshots/dashboard.png)

## Overview

Traditional HR workflows scatter employee records, leave approvals, attendance punches, and handbook policies across disconnected tools. This platform unifies core HR operations into a single **Next.js 16 (App Router)** application backed by **PostgreSQL (Neon) + Prisma 7**, **S3/MinIO object storage**, and a **LangChain.js AI Assistant** that can:

- Answer policy questions grounded strictly in authorized company documents using **permission-aware Retrieval-Augmented Generation (RAG)** with inline source citations.
- Execute **27 role-scoped HR tools** across `EMPLOYEE`, `MANAGER`, and `SYSTEM_ADMIN` roles via streaming natural-language chat.
- Protect consequential AI mutations with **two-phase human-in-the-loop confirmation cards**, pre-flight database validation, and atomic claiming.
- Enforce **server-authoritative authorization, timestamps, concurrency guards, and audit logging** on every UI and AI action.

---

## Screenshots

### AI Assistant (Permission-Aware RAG & Tool Calling)
Streams grounded answers directly from indexed company policies with inline source citations, action status indicators, and role-relevant suggestion chips.

![AI Assistant with RAG policy citation](docs/screenshots/ai-assistant.png)

### Leave Management
Organization-wide leave request tracking with status badges (`Pending`, `Approved`, `Rejected`, `Cancelled`), calculated working days, reviewer notes, search/status filtering, and cancellation controls.

![Leave Management](docs/screenshots/leave-management.png)

### Employee Directory
Invite-only workforce directory with department/status filters, sorting, reporting-line management, role assignment, and account activation controls.

![Employee Directory](docs/screenshots/employees.png)

### Departments
Create, update, and safely manage organizational departments with headcount visibility and deletion guards when employees are assigned.

![Departments](docs/screenshots/departments.png)

### Document Repository & AI Indexing
Private S3/MinIO document store supporting PDF, DOCX, and TXT uploads, versioning, access scopes, live vector indexing status (`Indexed`), and 60-second presigned download URLs.

![Documents Repository](docs/screenshots/documents.png)

---

## Key Features

### 1. Invite-Only Auth & Data-Driven RBAC
- Strictly invite-only onboarding (`Invite` model) — no public self-registration; roles always originate from the verified database record, never from client input.
- NextAuth v5 (beta) with JWT sessions, `bcryptjs` password hashing (configurable rounds, default `12`), and secure email verification / password reset token flows.
- Three organizational tiers (`SYSTEM_ADMIN`, `MANAGER`, `EMPLOYEE`) enforced independently on every Server Action, API route, service function, and AI tool via `lib/authorization/rbac.ts` and `lib/authorization/access.ts`.
- Reporting-line cycle detection, atomic `EMPLOYEE ↔ MANAGER` role transitions (self-changes blocked, last active `SYSTEM_ADMIN` safeguarded), and safe employee deactivation.

### 2. Conversational AI Assistant & 27 Role-Scoped Tools
- Built on **LangChain.js** with **OpenRouter** (`@langchain/openrouter`, default `openai/gpt-4o-mini`) and NDJSON token/event streaming persisted in PostgreSQL (`Conversation`, `ChatMessage`, `ToolExecution`).
- Strict role-based tool exposure in `lib/ai/tool-registry.ts`:
  - **Employee (11 tools):** `getCurrentDateTime`, `getMyProfile`, `getMyLeaveBalance`, `getMyLeaveRequests`, `createLeaveRequest`, `cancelLeaveRequest`, `getMyAttendance`, `checkIn`, `checkOut`, `requestAttendanceCorrection`, `searchCompanyDocuments`.
  - **Manager (+7 tools, 18 total):** `getMyTeam`, `getTeamAttendance`, `getTeamLeaveRequests`, `findPendingLeaveRequest`, `approveLeaveRequest`, `rejectLeaveRequest`, `getTeamLeaveSummary`.
  - **System Admin (+9 tools, 27 total):** `searchEmployees`, `getEmployeeDetails`, `manageEmployee`, `assignEmployeeRole`, `manageLeavePolicy`, `getTodayLeaveRequests`, `decideLeaveRequests`, `getOrganizationAttendance`, `manageCompanyDocuments`.
- **Two-phase confirmation workflow:** Mutating tools marked `requiresConfirmation` run a `preflight` check and pause for explicit user confirmation before executing atomically.
- Sliding-window rate limiting (`lib/ai/rate-limit.ts`, default `20 req/min` per user). *(Currently process-local in memory; see [Known Limitations](#known-limitations).)*

### 3. Permission-Aware RAG Pipeline
- Ingests `PDF` (`pdf-parse`), `DOCX` (`mammoth`), and `TXT` files from private S3/MinIO storage (`lib/ai/extract.ts`).
- Splits text with `RecursiveCharacterTextSplitter` (default `chunkSize: 1000`, `chunkOverlap: 200`) while preserving `documentId`, `versionId`, `page`, and `chunkIndex` metadata (`lib/ai/chunking.ts`).
- Generates embeddings via **Jina AI (`jina-embeddings-v3`)** when `JINA_API_KEY` is configured (falling back to OpenRouter `text-embedding-3-small`) and indexes batches in **Pinecone**.
- **Stale-vector prevention:** Replaces outdated version vectors and verifies `currentVersionId` before marking a document `INDEXED` so concurrent re-uploads never mix superseded content.
- **Zero-leakage retrieval:** `retrieveAuthorizedChunks` resolves the user's permitted documents from PostgreSQL *first*, returns immediately if empty (never issues an unfiltered query), applies a Pinecone metadata filter (`documentId`, `versionId`), and post-filters returned matches against database truth.

### 4. Concurrency-Safe Leave Management
- Lazy annual leave balance provisioning (`ensureBalances`) with configurable leave types, work schedules, holidays, and half-day (`AM`/`PM`) support.
- Working days are calculated server-side excluding non-working days and holidays, then frozen onto the request at submission.
- Approvals/rejections execute conditional updates (`WHERE id = ? AND status = 'PENDING'`) returning `ALREADY_DECIDED` on conflicting concurrent decisions.
- Atomic guarded balance deduction (`WHERE remainingDays >= days`) rolls back on insufficient balance; cancelling an approved request restores deducted days.

### 5. Server-Authoritative Attendance Tracking
- Only server-generated timestamps are accepted, resolved strictly in `ORG_TIMEZONE`.
- Database partial unique index (`AttendanceRecord_employee_date_original_uq` on `(employeeId, date) WHERE source = 'ORIGINAL'`) prevents duplicate check-ins under race conditions.
- Append-only `AttendanceEvent` ledger (`CHECK_IN` / `CHECK_OUT`).
- Approved attendance corrections create a new `CORRECTED` record linked via `linkedRecordId`, preserving the original record intact.

### 6. Secure Document Storage & Auditability
- Validates uploads against MIME type, binary magic-byte inspection (`PDF`, `DOCX`, `TXT`), and a `20 MB` maximum size; computes and stores SHA-256 checksums.
- Automatic cleanup of orphaned S3 objects if database metadata persistence fails.
- Visibility scoping: `ALL_EMPLOYEES`, `MANAGERS_ADMINS`, and `RESTRICTED` (explicit per-user `DocumentPermission` grants).
- Short-lived `60-second` presigned download URLs.
- Announcements (`ALL_EMPLOYEES` or `DEPARTMENT`), idempotent `AnnouncementRead` state, deduplicated notifications (`dedupeKey` handling Prisma `P2002`), and tamper-evident `AuditLog` entries tracking `AuditOrigin.UI` vs. `AuditOrigin.AI`.

### 7. Role-Segmented Dashboards
- Dedicated **Administrator**, **Manager**, and **Employee** dashboards fetched server-side with **Recharts** visualizations for attendance trends, leave outcomes, KPI cards, team attendance, pending approval queues, and personal check-in/out actions.

---

## Engineering Highlights

- **Security by design:** Server-side RBAC on every entry point, magic-byte file verification, invite-only role binding, presigned short-lived downloads, and sanitized `ActionResult<T>` errors that never leak raw DB errors or stack traces.
- **Database concurrency & integrity:** Atomic transactions, conditional state transitions (`PENDING` guards), guarded balance deductions, partial unique indexes, additive read-path index migrations, and `lib/db/read-retry.ts` for resilient reads.
- **Safe agentic AI:** Tool registry validation (`validateToolRegistry`), pre-flight checks + human confirmation before mutations, and DB pre-/post-filtered RAG to eliminate unauthorized policy leakage.
- **End-to-end type safety & quality:** Strict TypeScript (`tsc --noEmit`), Zod v4 runtime validation across forms, env vars, and AI tool schemas, plus **24 Vitest test files** under `tests/`.

---

## Architecture

```mermaid
flowchart LR
  User["User (Admin / Manager / Employee)"] --> Next["Next.js 16 App Router\nRSC + Server Actions + API Routes"]
  Next --> Auth["NextAuth v5 + RBAC\nlib/auth & lib/authorization"]
  Auth --> Services["Domain Services\nlib/services/*"]
  Services --> PG["PostgreSQL (Neon)\nPrisma 7 (24 Models)"]
  Services --> S3["S3 / MinIO\nPrivate Document Storage"]

  Next --> Agent["AI Agent (LangChain.js)\nOpenRouter LLM + 27 Tools"]
  Agent --> Confirm["Two-Phase Confirmation\n& Pre-flight Validation"]
  Confirm --> Services
  Agent --> RAG["Permission-Aware RAG\nDB Pre/Post-Filter"]
  RAG --> PG
  RAG --> Emb["Jina AI / OpenAI\nEmbeddings"]
  RAG --> PC["Pinecone\nVector Index"]
```

### Repository Structure

```text
app/
  (auth)/                 # Login, invite accept, forgot/reset password
  (dashboard)/            # Role-segmented dashboards, employees, departments,
                          # leaves, attendance, documents, announcements,
                          # notifications, profile, ai-assistant
  api/                    # NextAuth, chat/streaming/confirm, documents,
                          # dashboard metrics, notifications, health
components/               # Reusable UI (shadcn/ui), chat cards, dashboards
lib/
  ai/                     # Agent, provider, adapters, chunking, extraction,
                          # indexing, RAG, rate limiter, tool registry & runner
    tools/                # Employee, manager, admin, RAG, and resolver tools
  auth/                   # NextAuth config, session helpers, bcrypt utils
  authorization/          # Pure RBAC definitions & DB-backed hierarchy checks
  db/                     # Database helpers & read-retry logic
  mail/                   # Optional Nodemailer transport
  services/               # Business logic returning standardized ActionResult<T>
  validations/            # Zod schemas
prisma/
  schema.prisma           # 24 relational models & enums
  migrations/             # Prisma migrations (source of truth)
scripts/
  create-admin.ts         # Bootstrap initial SYSTEM_ADMIN account
  seed-phase2.ts          # Seed default leave types & schedule configuration
tests/                    # 24 Vitest unit & integration test files
docs/
  DATABASE-MIGRATIONS.md  # Migration workflow & deployment checks
  screenshots/            # Application screenshots used in this README
```

---

## Tech Stack

| Layer | Technology |
| :--- | :--- |
| **Runtime & Package Manager** | Bun (`1.4.3`) |
| **Framework & UI** | Next.js (`16.4.0`, App Router, Turbopack), React (`19.3.0`), TypeScript (`5`) |
| **Styling & Charts** | Tailwind CSS v4, shadcn/ui, Radix UI, Lucide Icons, Sonner, Recharts (`3.8`) |
| **Database & ORM** | PostgreSQL (Neon), Prisma (`7.10.0`), `@prisma/adapter-pg` |
| **Authentication & Security** | NextAuth (`5.0.0-beta.32`), `bcryptjs` (`3.0.3`), Zod (`4.6.7`) |
| **Object Storage** | AWS S3 / MinIO (`@aws-sdk/client-s3`, `@aws-sdk/s3-request-presigner`) |
| **AI & Vector Search** | LangChain.js (`1.5.16`), OpenRouter (`@langchain/openrouter`), Jina AI (`jina-embeddings-v3`) / OpenAI Embeddings, Pinecone (`9.0.0`) |
| **Document Parsing** | `pdf-parse` (`2.4.5`), `mammoth` (`1.13.0`), `@langchain/textsplitters` |
| **Testing & Tooling** | Vitest (`5.0.4`), ESLint (`9`), Prettier (`3.9`) |

---

## Getting Started

### Prerequisites
- [Bun](https://bun.sh/) (`>= 1.4`)
- PostgreSQL database (e.g., [Neon](https://neon.tech/))
- S3-compatible object storage (AWS S3 or local MinIO)
- API keys for OpenRouter, Pinecone, and Jina AI *(optional if only running non-AI HR modules)*

### 1. Clone & Install

```bash
git clone https://github.com/<your-username>/ai-hr-management-app.git
cd ai-hr-management-app
bun install
```

### 2. Configure Environment Variables

Create a `.env` file in the repository root based on `.env.example`:

```bash
cp .env.example .env
```

| Variable | Required | Description |
| :--- | :---: | :--- |
| `DATABASE_URL` | Yes | Pooled PostgreSQL connection string |
| `DIRECT_URL` | Yes* | Direct PostgreSQL URL used for migrations |
| `AUTH_SECRET` | Yes | NextAuth session signing secret |
| `NEXTAUTH_URL` / `APP_URL` | Yes | Application base URL (default: `http://localhost:3000`) |
| `ORG_TIMEZONE` | No | IANA timezone for authoritative attendance dates (default: `UTC`, e.g., `Asia/Kolkata`) |
| `BCRYPT_ROUNDS` | No | Salt rounds for password hashing (default: `12`) |
| `OPEN_ROUTER_KEY` | For AI | OpenRouter API key for chat streaming & tool calling |
| `OPENROUTER_MODEL` | No | OpenRouter model ID (default: `openai/gpt-4o-mini`) |
| `JINA_API_KEY` | For RAG | Jina AI key for `jina-embeddings-v3` (falls back to OpenRouter `text-embedding-3-small`) |
| `PINECONE_API_KEY` | For RAG | Pinecone API key for vector indexing & queries |
| `PINECONE_INDEX_NAME` | No | Pinecone index name (default: `hr-app-docs`) |
| `AWS_ENDPOINT_URL_S3` | For Docs | Custom endpoint (required for MinIO / S3-compatible providers) |
| `AWS_ACCESS_KEY_ID` | For Docs | Object storage access key |
| `AWS_SECRET_ACCESS_KEY` | For Docs | Object storage secret key |
| `AWS_REGION` | No | S3 region (default: `us-east-2`) |
| `AWS_S3_BUCKET_NAME` | No | Private bucket name (default: `hr-app-docs`) |
| `GMAIL_USER` / `EMAIL_PASSWORD` | No | Optional SMTP credentials for invite & reset emails |
| `REDIS_URL` | No | Reserved for distributed rate limiting/caching |
| `ADMIN_EMAIL` / `ADMIN_NAME` / `ADMIN_PASSWORD` | Seed | Initial admin credentials used by `scripts/create-admin.ts` |

### 3. Run Database Migrations & Seed Defaults

```bash
bun x prisma generate
bun x prisma migrate deploy
bun run scripts/seed-phase2.ts
bun run scripts/create-admin.ts
```

> See [docs/DATABASE-MIGRATIONS.md](docs/DATABASE-MIGRATIONS.md) for local migration authoring and production deployment guidelines.

### 4. Start the Development Server

```bash
bun run dev
```

Open [http://localhost:3000](http://localhost:3000) and sign in with the bootstrapped administrator credentials.

---

## Testing & Quality Checks

```bash
bun x vitest run       # Run all 24 unit & integration test suites
bun run typecheck      # TypeScript strict check (tsc --noEmit)
bun run lint           # ESLint compliance
bun run build          # Production build verification
```

Test coverage spans RBAC boundaries, invite schemas, department/employee rules, leave concurrency & balance restoration, attendance duplicate guards, document validation, announcements & deduplicated notifications, dashboard aggregation, read retries, tool registry integrity, streaming chat, pre-flight confirmations, and RAG indexing robustness.

---

## Known Limitations

- **No public sign-up:** Accounts are provisioned exclusively via administrator invites.
- **Process-local AI rate limiting:** `lib/ai/rate-limit.ts` uses an in-memory sliding window (`20 req/min`). In multi-instance deployments, back it with Redis using `REDIS_URL`.
- **No payroll engine or biometric hardware integration:** Focused on core HR operations, leave, attendance, document RAG, and AI workflow automation.
- **Single-factor credential auth:** Email/password with bcrypt + JWT; MFA/SSO are natural future additions.

---

## License

This project is open source and licensed under the [MIT License](./LICENSE).
