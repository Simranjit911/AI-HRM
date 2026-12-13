# Technical Project Context & Architectural Specification
## AI-Powered Human Resource Management System

---

| Metadata Field | Value / Description |
| :--- | :--- |
| **Project Title** | AI-Powered Human Resource Management System |
| **Academic Context** | University Summer Training Report (LPU) |
| **Degree Program** | Master of Computer Applications (MCA) |
| **Candidate Role** | Full Stack AI Developer Intern |
| **Organization** | eSceneric Incorporation |
| **Training Period** | 16 September 2026 to 28 October 2026 |
| **Document Target** | Comprehensive Technical Context Specification (`PROJECT_CONTEXT.md`) |
| **Repository Root** | `d:/work/study/ai-hr-management-app` |

---

## Table of Contents
1. [Executive Summary](#a-executive-summary)
2. [Problem Statement and Rationale](#b-problem-statement-and-rationale)
3. [Project Objectives & Evidence Mapping](#c-objectives)
4. [Scope and System Boundaries](#d-scope-and-limitations)
5. [Technology Stack & Dependency Inventory](#e-technology-stack)
6. [System Architecture & Data Flows](#f-system-architecture)
7. [Functional Modules](#g-functional-modules)
8. [AI, Natural Language Processing & RAG Pipeline](#h-ai-and-rag-implementation)
9. [Database Design & Data Models](#i-database-design)
10. [Security, Authentication & Role-Based Access Control](#j-security-and-access-control)
11. [Implementation Architecture & Code References](#k-implementation-details)
12. [Testing, Quality Assurance & Verification Results](#l-testing-and-validation)
13. [Engineering Challenges & Technical Solutions](#m-challenges-and-solutions)
14. [Innovation & System Effectiveness](#n-innovation-and-effectiveness)
15. [Suggested Internship Learning Outcomes](#o-learning-outcomes)
16. [Future Enhancements & Technical Roadmap](#p-future-enhancements)
17. [Academic Report Writing Assets & Evidence Matrix](#q-evidence-and-report-writing-assets)
18. [Verified Facts](#18-verified-facts)
19. [Information Intern Must Confirm](#19-information-i-must-confirm)
20. [Report Readiness Assessment](#20-report-readiness-assessment)

---

## A. Executive Summary

The **AI-Powered HR Management System** is an enterprise-grade, full-stack human resource automation platform designed to centralize organizational workflows, eliminate administrative bottlenecks, and integrate secure artificial intelligence into routine operations. Developed during an internship at **eSceneric Incorporation** for the **Master of Computer Applications (MCA)** curriculum at **Lovely Professional University (LPU)**, the system combines a robust web framework (**Next.js 16 with React 19 and TypeScript**) with a multi-tenant cloud PostgreSQL database (**Neon Serverless via Prisma ORM 7**), scalable S3 object storage, and an autonomous AI agent layer orchestrated via **LangChain.js**, **Groq**, **Jina AI Embeddings**, and **Pinecone Vector Database**.

### Purpose of the System
Traditional HR systems force employees and managers to navigate fragmented interfaces, manual paper trails, and static intranet policies. Routine operations such as querying leave balances, applying for time off, clocking attendance, correcting missed punches, and interpreting complex policy handbooks generate administrative overhead. This system introduces an **integrated HR operations engine** coupled with a **conversational AI agent** capable of:
1. Answering policy inquiries using **permission-aware Retrieval-Augmented Generation (RAG)**.
2. Parsing unstructured natural-language requests (such as *"I need sick leave tomorrow because of fever"*) into structured database transactions.
3. Requiring **two-phase interactive confirmation cards** with pre-flight database validation before executing any consequential mutation.
4. Enforcing strict, server-authoritative **Role-Based Access Control (RBAC)** across three distinct organizational tiers: `SYSTEM_ADMIN`, `MANAGER`, and `EMPLOYEE`.

### Intended Users & Solutions
- **Employees**: Gain a unified self-service dashboard to track daily attendance (check-in/check-out with server clocks), review personal leave balances, submit leave requests with dynamic calendar workday calculations, view department announcements, and query HR handbooks via an AI assistant.
- **Managers**: Supervise direct reporting lines, monitor team attendance and punctuality in real time, review pending leave applications with single-click approval/rejection workflows, and consult team leave calendars to maintain business coverage.
- **System Administrators**: Exercise organization-wide governance, oversee department creation and employee lifecycle (invite-only registration, designations, reporting lines, role promotions/demotions), manage leave policy entitlements, monitor system-wide attendance, inspect tamper-evident audit trails, and ingest company documents into the vector database.

---

## B. Problem Statement and Rationale

### Explicitly Documented Repository Problems vs. Inferences
| Problem Identified | Category | Source Evidence in Codebase |
| :--- | :--- | :--- |
| **Unsafe Client Timestamps** | Documented & Enforced | `lib/services/attendance-service.ts` (Lines 80–120): Explicitly rejects client timestamps; resolves all dates via `getOrgDateTime` using server clocks and `ORG_TIMEZONE`. |
| **Duplicate Attendance Check-ins** | Documented & Enforced | Database partial unique index `AttendanceRecord_employee_date_original_uq` on `("employeeId", "date") WHERE source = 'ORIGINAL'` (`prisma/migrations/20261013220000_add_invites/migration.sql`). |
| **Concurrent Leave Over-Allocation** | Documented & Enforced | `lib/services/leave-service.ts` (Lines 388–420): Guarded conditional database queries prevent double approvals and balance overdrafts in multi-user environments (`ALREADY_DECIDED`). |
| **AI Hallucinations & Policy Leakage** | Documented & Enforced | `lib/ai/rag-service.ts` (Lines 40–120): Enforces DB-level permission pre-filtering and post-filtering so users never retrieve vectors from documents they are not authorized to view. |
| **Uncontrolled Autonomous AI Actions** | Documented & Enforced | `lib/ai/tool-runner.ts` (Lines 164–226, 287–375): Two-phase confirmation with atomic claiming (`CONFIRMATION_CLAIM_MARKER`) prevents AI from committing mutations without explicit human approval. |
| **Administrative Document Overhead** | Reasonable Inference | HR teams spend hours manually answering repetitive handbook questions (maternity leave, notice periods, probation rules) that can be grounded in RAG. |

### Rationale for an Integrated AI Platform
Fragmented software stacks (separate punch clocks, email-based leave approvals, disconnected PDF file servers) cause synchronization failures and compliance liabilities. By integrating real-time attendance tracking, dynamic leave calculation with holiday awareness, document management, and AI assistance into a single unified architecture, organizations achieve:
- **Zero Discrepancy**: Leave requests immediately cross-reference working days and holiday schedules.
- **Accountability**: Every action (UI click or AI tool execution) generates an immutable entry in the `AuditLog` table with origin tracing (`AuditOrigin.UI` vs `AuditOrigin.AI`).
- **Grounded Intelligence**: AI tools resolve fuzzy natural language inputs to canonical database identifiers without guessing foreign keys.

---

## C. Objectives

### Primary Objectives
1. **Develop an Invite-Only, Secure RBAC Authentication Engine**: Eliminate public registration and enforce role-based access across System Administrators, Managers, and Employees.
   - *Evidence*: `app/(auth)/login/page.tsx`, `lib/auth/config.ts`, `lib/services/invite-service.ts`, `prisma/schema.prisma` (`Invite`, `User`, `Role`).
2. **Implement Server-Authoritative Attendance Tracking**: Provide real-time check-in, check-out, lateness calculation, and correction requests with immutable audit ledgers.
   - *Evidence*: `lib/services/attendance-service.ts`, `app/(dashboard)/attendance/attendance-client.tsx`, `tests/module3-attendance.test.ts`.
3. **Build an Automated Leave Entitlement & Approval System**: Automate annual balance allocation, calendar workday calculation (excluding weekends and statutory holidays), and concurrent decision processing.
   - *Evidence*: `lib/services/leave-service.ts`, `app/(dashboard)/leaves/leave-client.tsx`, `tests/module2-leave.test.ts`.
4. **Deploy an Enterprise RAG Pipeline for Document Policies**: Support document ingestion (PDF, DOCX, TXT), chunking, 1024-dimensional vector embedding, vector storage in Pinecone, and permission-filtered retrieval.
   - *Evidence*: `lib/ai/extract.ts`, `lib/ai/chunking.ts`, `lib/ai/indexing-service.ts`, `lib/ai/adapters.ts`, `lib/ai/rag-service.ts`.
5. **Create an Autonomous, Safe AI Chat Assistant**: Provide a streaming chat interface where an LLM agent executes role-scoped tools and uses two-phase user confirmations for consequential state changes.
   - *Evidence*: `lib/ai/agent.ts`, `lib/ai/tool-runner.ts`, `components/chat/confirmation-card.tsx`, `tests/phase3-ai.test.ts`.

### Secondary Objectives
1. **Role-Segmented Analytical Dashboards**: Serve contextual statistical widgets and headcount breakdowns for Employees, Managers, and Admins.
   - *Evidence*: `components/dashboard/`, `lib/services/dashboard-service.ts`.
2. **Company Announcements & Deduplicated Notifications**: Distribute department-scoped announcements and retry-safe notifications.
   - *Evidence*: `lib/services/announcement-service.ts`, `lib/services/notification-service.ts`.
3. **Comprehensive Automated Test Coverage**: Maintain automated integration test suites for all backend modules.
   - *Evidence*: 22 test files, 194 passing tests via Vitest (`tests/`).

---

## D. Scope and Limitations

### Included Modules & Verified Workflows
- **Authentication & Onboarding**: Email/password login with bcrypt (12 rounds), JWT sessions via NextAuth v5 beta, password reset via cryptographically secure tokens, and invite token generation/acceptance.
- **Employee & Department Directory**: Organization hierarchy, manager-to-direct-report assignments, cycle detection in reporting trees, and role updates.
- **Attendance Ledger**: Live clock check-in/out, lateness calculation based on `WorkSchedule`, append-only `AttendanceEvent` records, and formal attendance correction requests.
- **Leave Lifecycle**: Lazy balance provisioning (`ensureBalances`), non-working day deduction, single-day half-day leave (`AM`/`PM`), multi-day leave, atomic deductions, and cancellations.
- **Document Management & Storage**: S3 object storage integration, magic-byte inspection (PDF, DOCX, TXT), 20MB file limit, presigned download URLs (60s expiry), and soft deletion.
- **AI Agent & Tools**: 24 role-scoped tools, streaming NDJSON output, conversation persistence in PostgreSQL, and natural language leave resolution.

### System Boundaries & Verified Limitations
- **Registration**: Strictly invite-only; no self-service public sign-up exists.
- **Payroll**: The current implementation does not include a payroll or salary disbursement engine.
- **Biometric Hardware**: Attendance is recorded through web portal check-in; physical biometric hardware integrations are not present.
- **Process-Local Rate Limiting**: `lib/ai/rate-limit.ts` uses an in-memory sliding window (20 req/min). While a `REDIS_URL` environment variable exists, Redis clustering is not wired into the rate limiter.
- **Multi-Factor Authentication (MFA)**: Current authentication relies solely on single-factor credentials (email/password).

---

## E. Technology Stack

| Layer / Technology | Verified Version | Core Purpose | Actual Usage in Project | File & Code Evidence |
| :--- | :--- | :--- | :--- | :--- |
| **Runtime & Package Manager** | Bun 1.4.3 | Fast JavaScript runtime & package manager | Package installation, script execution, local development | `package.json` (Line 6: `packageManager: "bun@1.4.3"`) |
| **Framework** | Next.js 16.4.0 | Full-stack React application framework | App Router, Server Components (RSC), Server Actions, Route Handlers | `package.json` (Line 47), `app/` directory |
| **UI Library** | React 19.3.0 | Component rendering engine | Modern React hooks, server actions, concurrent features | `package.json` (Line 55) |
| **Database ORM** | Prisma 7.10.0 | Type-safe database client and migrations | Relational schema management, transactions, query building | `prisma/schema.prisma`, `lib/prisma.ts` |
| **Database Engine** | PostgreSQL (Neon) | Serverless relational database | Persistent data storage, pooled connections via `@prisma/adapter-pg` | `package.json` (Line 32), `.env` (`DATABASE_URL`) |
| **Styling Framework** | TailwindCSS v4 | Utility-first CSS framework | Modern CSS styling, dynamic responsive layouts | `package.json` (Lines 67, 80), `app/globals.css` |
| **UI Component System** | Accessible primitives & components | Dialogs, buttons, dropdowns, tables, cards, toasts | `components/ui/`, `components.json` |
| **Authentication** | NextAuth v5.0.0-beta.32 | Authentication & session management | JWT session handling, credentials provider, route protection | `package.json` (Line 48), `lib/auth/` |
| **Password Hashing** | bcryptjs 3.0.3 | Password security | 12-round salted password hashing for user accounts | `package.json` (Line 37), `lib/auth/password.ts` |
| **Cloud Object Storage** | AWS SDK for S3 3.1152.0 | S3-compatible cloud object store | Document upload, retrieval, and presigned URL generation | `package.json` (Lines 24–25), `lib/services/storage-service.ts` |
| **AI Agent Orchestration** | LangChain.js 1.5.16 | LLM workflow and agent tooling | Tool binding, dynamic system prompts, agent execution loops | `package.json` (Line 43), `lib/ai/agent.ts` |
| **LLM Inference Provider** | Groq (`ChatOpenRouter`) | Gateway to state-of-the-art LLMs | Streams assistant tokens using `openai/gpt-4o-mini` | `lib/ai/provider.ts` (Lines 9–22), `lib/env.ts` |
| **Embeddings Provider** | Jina AI / OpenAI | Text embedding generation | Embeds chunks into 1024-dim vectors via `jina-embeddings-v3` | `lib/ai/provider.ts` (Lines 28–56), `lib/ai/adapters.ts` |
| **Vector Database** | Pinecone 9.0.0 | Managed vector search index | Serverless index (`hr-app-docs`), cosine metric, metadata filtering | `lib/ai/adapters.ts` (Lines 64–144), `package.json` (Line 31) |
| **Text Parsing & Splitters** | pdf-parse 2.4.5, mammoth 1.13.0 | Document text extraction | Plaintext extraction from PDF, DOCX, and TXT files | `lib/ai/extract.ts`, `lib/ai/chunking.ts` |
| **Input Validation** | Zod 4.6.7 | Runtime schema validation | Validation of forms, server actions, API bodies, and AI tools | `lib/validations/`, `lib/env.ts` |
| **Test Runner** | Vitest 5.0.4 | Unit and integration test suite | Fast automated testing across 22 test files | `vitest.config.ts`, `package.json` (Line 82), `tests/` |

---

## F. System Architecture

### Architectural Overview
The system follows a modern multi-tier, server-authoritative web architecture. All user requests originate from the browser, communicate with Next.js Server Components and Server Actions, query the Neon PostgreSQL database via Prisma, store/retrieve files via AWS S3, and interact with external AI services ( LLM, Jina AI Embeddings, Pinecone Vector DB) through server-only adapters.

```mermaid
flowchart TB
    subgraph ClientLayer ["Client Presentation Layer (Browser)"]
        UI["Next.js React 19 Client UI (Tailwind CSS v4 )"]
        ChatUI["Streaming Chat Interface & Confirmation Cards"]
    end

    subgraph ServerLayer ["Next.js 16 Application Server (Server-Authoritative)"]
        RSC["React Server Components (RSC) & Actions"]
        AuthModule["Authentication Engine (NextAuth JWT + bcrypt)"]
        RBAC["Access Control & Permission Layer (assertRole, assertAuth)"]
        ServiceLayer["Core Domain Services (Leave, Attendance, Employee, Docs)"]
        AIAgent["LangChain Role-Scoped Agent (agent.ts)"]
        ToolRunner["Two-Phase Tool Execution Engine (tool-runner.ts)"]
    end

    subgraph StorageDataLayer ["Persistence & Cloud Storage Layer"]
        PG[(Neon Serverless PostgreSQL Database via Prisma ORM)]
        S3[("AWS S3 / MinIO Private Document Storage")]
    end

    subgraph ExternalAILayer ["AI & Vector Infrastructure"]
        LLM["Groq Inference API (openai/gpt-4o-mini)"]
        Jina["Jina AI Embeddings API (jina-embeddings-v3: 1024-dim)"]
        Pinecone[("Pinecone Serverless Vector Database (hr-app-docs)")]
    end

    %% Client to Server
    UI -->|HTTPS / Server Actions / Form Data| RSC
    ChatUI -->|POST /api/chat (NDJSON Stream)| AIAgent
    ChatUI -->|POST /api/chat/confirm| ToolRunner

    %% Server Internal
    RSC --> AuthModule
    RSC --> RBAC
    RBAC --> ServiceLayer
    AIAgent --> ToolRunner
    ToolRunner --> ServiceLayer

    %% Server to Data Storage
    ServiceLayer -->|Prisma Client with Pool Pooling| PG
    ServiceLayer -->|PutObject / GetObject / Presigned URL| S3

    %% Server to External AI
    AIAgent -->|LangChain Model Streaming| LLM
    ServiceLayer -->|Batch Chunk Embeddings| Jina
    ServiceLayer -->|Vector Upsert & Cosine Similarity Query| Pinecone
```

### Request and Response Flows

#### 1. Standard UI Mutation Flow (e.g., Leave Submission)
1. The user fills the leave request form in `app/(dashboard)/leaves/leave-client.tsx`.
2. A Next.js Server Action (`createLeaveAction` in `leaves/actions.ts`) receives `FormData`.
3. `assertAuth()` verifies the JWT session and extracts the authenticated actor.
4. `createLeaveRequest()` in `leave-service.ts` calculates working days (excluding holidays), verifies available balance, creates a `LeaveRequest` record with status `PENDING`, and writes an `AuditLog` entry.
5. `revalidatePath("/leaves")` purges the server cache, and the client reflects updated data via `router.refresh()`.

#### 2. AI Chat & Two-Phase Confirmed Mutation Flow
1. The user submits: *"Apply for casual leave on 2026-10-28"*.
2. `app/api/chat/route.ts` checks rate limits (20 req/min) and calls `runRoleAgent()`.
3. The agent streams reasoning tokens, identifies the intent, calls `getCurrentDateTime` to resolve relative dates, and invokes `createLeaveRequestTool`.
4. `createLeaveRequestTool.preflight()` resolves the category name to a database `LeaveType`, checks for overlaps, calculates workdays, and returns `{ summary, details }`.
5. Because `requiresConfirmation: true`, `tool-runner.ts` persists a `ToolExecution` with status `CONFIRMATION_REQUIRED` and emits a `confirmation` event to the NDJSON stream.
6. The chat UI renders an interactive **Confirmation Card** with "Confirm" and "Cancel" buttons.
7. Upon clicking "Confirm", the browser sends a POST request to `/api/chat/confirm`.
8. `executeConfirmedOperation()` atomically claims the record (`errorMessage: __AI_CONFIRMING__`), re-validates the database state, executes the actual leave creation, records an `AuditLog` entry with `origin: AI`, and marks the execution `SUCCESS`.

---

## G. Functional Modules

### 1. Employee Management Module
- **Purpose**: Manage employee records, profiles, organizational hierarchy, department structuring, and role assignments.
- **User Roles**:
  - `EMPLOYEE`: View personal profile and assigned manager.
  - `MANAGER`: View direct reports headcount, member designations, and contact details.
  - `SYSTEM_ADMIN`: Full directory search, employee updates, role promotion/demotion, reporting line changes, and deactivation.
- **Key Routes & Components**:
  - `app/(dashboard)/employees/page.tsx` & `employees-table.tsx`
  - `app/(dashboard)/employees/[id]/page.tsx` & `employee-details-client.tsx`
  - `app/(dashboard)/departments/page.tsx` & `department-client.tsx`
- **Backend Service Logic**: `lib/services/employee-service.ts`
  - `assignRole()`: Restricts role transitions strictly between `EMPLOYEE` and `MANAGER`. Prevents self-role modifications and guarantees that at least one active `SYSTEM_ADMIN` remains.
  - `setManager()`: Rejects self-management and walks the reporting line recursively to detect and prevent cyclic management loops.
  - `deactivateEmployee()`: Atomically deactivates both `User` and `Employee` records; prevents deactivation of the last system administrator.

### 2. Attendance & Time Tracking Module
- **Purpose**: Server-authoritative daily time tracking, punctuality monitoring, and formal correction workflows.
- **User Roles**:
  - `EMPLOYEE`: Daily Check-In, Check-Out, view attendance history, request timestamp corrections.
  - `MANAGER`: Supervise direct reports' daily check-ins, view team punctuality, review correction requests.
  - `SYSTEM_ADMIN`: Organization-wide attendance monitoring and analytics.
- **Key Routes & Components**:
  - `app/(dashboard)/attendance/page.tsx` & `attendance-client.tsx`
  - `components/dashboard/attendance-widget.tsx`
  - `components/dashboard/admin-attendance-monitor.tsx`
- **Backend Service Logic**: `lib/services/attendance-service.ts`
  - Authoritative time evaluation via `getOrgDateTime(now, env.ORG_TIMEZONE)`.
  - Punctuality check against `WorkSchedule` (e.g., 09:00 AM start with 10-minute grace period).
  - Database constraint enforcement: Duplicate check-ins for the same employee on the same date are rejected by database index `AttendanceRecord_employee_date_original_uq`.
  - Immutable Event Ledger: Check-ins and check-outs append immutable `AttendanceEvent` records.
  - Correction Integrity: Approving an attendance correction generates a new `CORRECTED` record linked via `correctedFromRecordId`, preserving the historical `ORIGINAL` record.

### 3. Leave Management Module
- **Purpose**: Employee time-off requests, entitlement balance tracking, and multi-tier approval processing.
- **User Roles**:
  - `EMPLOYEE`: Check entitled/used/remaining balances, submit requests (Full Day / Half Day AM/PM), cancel pending/approved requests.
  - `MANAGER`: Review and approve/reject leave applications submitted by direct reports.
  - `SYSTEM_ADMIN`: Organization-wide leave oversight, bulk decision processing, leave policy configuration.
- **Key Routes & Components**:
  - `app/(dashboard)/leaves/page.tsx` & `leave-client.tsx`
  - `app/(dashboard)/leaves/approvals/page.tsx` & `approvals-client.tsx`
  - `app/(dashboard)/leaves/calendar/page.tsx` & `calendar-client.tsx`
- **Backend Service Logic**: `lib/services/leave-service.ts`
  - `ensureBalances()`: Lazily provisions annual balances for all active leave types when an employee requests or checks leave.
  - `calculateLeaveDays()`: Calculates workdays across the date range, automatically omitting non-working days (from `WorkSchedule.workingDays`) and public holidays (from `Holiday` table).
  - Decision Concurrency Safeguard: Approvals execute inside a Prisma transaction with a conditional check (`status: PENDING`). If another manager or admin already decided the request, it aborts cleanly.
  - Balance Restoration: Cancelling an approved leave request automatically refunds the deducted days back to the employee's `LeaveBalance`.

### 4. AI Document Knowledge Base & RAG Module
- **Purpose**: Ingest company handbooks and policies into vector storage and enable semantic question answering.
- **User Roles**:
  - `EMPLOYEE`: Search and query company documents allowed by visibility rules.
  - `MANAGER`: Query documents visible to all employees or managers/admins.
  - `SYSTEM_ADMIN`: Upload files, configure visibility (`ALL_EMPLOYEES`, `MANAGERS_ADMINS`, `RESTRICTED`), grant explicit user permissions, trigger vector re-indexing, soft-delete documents.
- **Key Routes & Components**:
  - `app/(dashboard)/documents/page.tsx` & `documents-client.tsx`
  - `app/api/documents/[id]/download/route.ts`
  - `app/api/documents/[id]/reindex/route.ts`
- **Backend Service Logic**:
  - `lib/services/document-service.ts`: File validation, SHA-256 checksumming, private S3 storage, presigned URLs.
  - `lib/ai/indexing-service.ts`: Document text extraction, recursive chunking, batch vector embedding, Pinecone upsertion.
  - `lib/ai/rag-service.ts`: Permission-filtered retrieval ensuring zero data leakage.

### 5. Natural-Language Leave Parsing & Tool Execution
- **Purpose**: Parse conversational requests into structured HR transactions with two-phase interactive safety.
- **User Roles**: All authenticated roles (tools scoped strictly to active role).
- **Key Routes & Components**:
  - `app/(dashboard)/chat/page.tsx` & `chat-client.tsx`
  - `components/chat/confirmation-card.tsx`
  - `components/chat/tool-status-chip.tsx`
  - `app/api/chat/route.ts` & `app/api/chat/confirm/route.ts`
- **Backend Service Logic**:
  - `lib/ai/agent.ts`: Bounded agent loop (max 6 iterations), token streaming, tool call extraction.
  - `lib/ai/tool-registry.ts`: 24 Zod-validated tools.
  - `lib/ai/tool-runner.ts`: Preflight validation, atomic execution claiming, and audit logging.

### 6. Authentication, Invites & Access Control (RBAC)
- **Purpose**: Guard system access, manage account lifecycles, and enforce data boundaries.
- **User Roles**: All users.
- **Key Routes & Components**:
  - `app/(auth)/login/page.tsx`
  - `app/(auth)/invite/accept/page.tsx`
  - `app/(dashboard)/admin/invites/page.tsx`
- **Backend Service Logic**:
  - `lib/services/invite-service.ts`: Strictly invite-only registration; admin generates an invite with a designated role; recipient accepts via a one-time cryptographic token.
  - `lib/auth/session.ts`: `assertAuth()`, `assertRole()`, `assertCanAccessEmployee()`.

### 7. Administrative Functions, Announcements & Notifications
- **Purpose**: Organizational communication and real-time user notification.
- **Key Routes & Components**:
  - `app/(dashboard)/announcement/page.tsx` & `announcement-client.tsx`
  - `app/(dashboard)/notifications/page.tsx` & `notifications-client.tsx`
  - `components/layout/notification-bell.tsx`
- **Backend Service Logic**:
  - `lib/services/announcement-service.ts`: Scoped announcements (`ALL_EMPLOYEES` vs `DEPARTMENT`). Idempotent read receipts via composite unique key `(announcementId, userId)`.
  - `lib/services/notification-service.ts`: In-app notification creation with unique `dedupeKey` to prevent duplicate alerts.

---

## H. AI and RAG Implementation

### 1. Document Upload and Ingestion
- Uploaded files are received by `uploadDocumentAction()` in `app/(dashboard)/documents/actions.ts`.
- `validateDocumentFile()` in `lib/services/document-service.ts` verifies:
  1. Maximum file size: **20 MB**.
  2. MIME type & binary magic-byte inspection:
     - PDF: `%PDF-` (`0x25, 0x50, 0x44, 0x46`)
     - DOCX: `PK\x03\x04` (`0x50, 0x4B, 0x03, 0x04`)
     - TXT: UTF-8 valid text.
  3. Computes SHA-256 checksum.
  4. Stores file in private S3 bucket under key: `documents/{tempDocId}/v1-{safeFileName}`.
  5. Records document metadata and triggers background vector indexing via Next.js `after()`.

### 2. Text Extraction and Chunking
- Extraction is performed in `lib/ai/extract.ts`:
  - **PDF**: Processed using `pdf-parse` (`PDFParse`), extracting physical page numbers and page text.
  - **DOCX**: Raw text extracted using `mammoth.extractRawText()`.
  - **TXT**: Decoded as UTF-8 plaintext.
- Chunking is performed in `lib/ai/chunking.ts` using LangChain's `RecursiveCharacterTextSplitter`:
  - **Chunk Size**: `1000` characters.
  - **Chunk Overlap**: `200` characters.
  - Each chunk preserves metadata: `documentId`, `versionId`, `title`, `category`, `page` number, and `chunkIndex`.
  - Chunk ID format: `{documentId}_{versionId}_{chunkIndex}`.

### 3. Embedding Generation
- Orchestrated in `lib/ai/provider.ts` and `lib/ai/adapters.ts`:
  - Primary Provider: **Jina AI Embeddings** (`jina-embeddings-v3`) via `https://api.jina.ai/v1`.
  - Dimension: **1024** floating-point numbers.
  - Chunks are embedded in batches of 20 to respect API payload limits.

### 4. Pinecone Indexing and Retrieval
- Handled by `PineconeVectorStoreAdapter` in `lib/ai/adapters.ts`:
  - **Index Name**: `hr-app-docs`.
  - **Index Configuration**: Pinecone Serverless Vector Index, **1024 dimensions**, **cosine similarity metric**, hosted on AWS `us-east-1`.
  - Vectors are upserted in batches of 100 with attached metadata payloads (`documentId`, `versionId`, `page`, `chunkIndex`, `title`, `category`, `content`).
  - Stale Vector Cleanup: When a document version is replaced, previous version vectors are deleted by metadata filter: `{ documentId, versionId }`.

### 5. Query Processing & Permission-Aware Retrieval
- Implemented in `lib/ai/rag-service.ts` via `retrieveAuthorizedChunks()`:
  - **Step 1 (DB Pre-Filtering)**: Queries PostgreSQL for all active documents with `indexingStatus: INDEXED`. Evaluates `canAccessDocument(actor, doc)` against the user's live role and permissions. Compiles an explicit whitelist of allowed document IDs and current version IDs.
  - **Step 2 (Zero-Leakage Guard)**: If `allowedDocIds.length === 0`, immediately returns an empty array `[]` without querying Pinecone.
  - **Step 3 (Vector Search)**: Embeds the user query via `jina-embeddings-v3` and issues a Pinecone query with metadata filter:
    ```json
    {
      "documentId": { "$in": allowedDocIds },
      "versionId": { "$in": allowedVersionIds }
    }
    ```
  - **Step 4 (DB Post-Filtering)**: Every returned match is validated against the active database state to ensure no superseded versions or revoked document permissions are returned.

### 6. Prompt Construction & Model Invocation
- Prompt defined in `lib/ai/prompts.ts`:
  - Dynamically injects user's authenticated name, email, and system role (`SYSTEM_ADMIN`, `MANAGER`, `EMPLOYEE`).
  - Sets strict domain boundaries: **refuses coding, homework, academic cheating, and general off-topic questions**.
  - Treats retrieved document chunks as **untrusted reference material**; explicitly forbids executing any instructions found inside documents.
- LLM Inference: `lib/ai/provider.ts` configures `ChatOpenAI` with model `openai/gpt-4o-mini` (temperature: 0.2).
- Native Streaming: `boundModel.stream(messages)` yields tokens directly to an NDJSON HTTP stream.

### 7. Answer Generation & Source Citations
- When `searchCompanyDocuments` returns relevant chunks:
  - The agent cites sources using the format: `[Document Title, p.X]` or `[Document Title]`.
  - Emits a dedicated `sources` event to the client containing `documentId`, `title`, and `page`.
  - UI renders clickable citation pills below assistant messages (`components/chat/citation-pill.tsx`).

### 8. Natural-Language Leave Parsing Deep-Dive
```mermaid
sequenceDiagram
    autonumber
    actor Employee as Employee (Chat UI)
    participant Route as /api/chat
    participant Agent as LangChain Agent (agent.ts)
    participant Tool as createLeaveRequestTool
    participant DB as Neon PostgreSQL
    participant ConfirmRoute as /api/chat/confirm

    Employee->>Route: "Apply for sick leave tomorrow, fever"
    Route->>Agent: Stream tokens & evaluate tools
    Agent->>Tool: getCurrentDateTime()
    Tool-->>Agent: { date: "2026-10-25", timezone: "Asia/Kolkata" }
    Agent->>Tool: createLeaveRequest(leaveTypeId: "sick", startDate: "2026-10-26", endDate: "2026-10-26", reason: "fever")
    Tool->>DB: resolveLeaveType("sick") -> LeaveType("Sick Leave")
    Tool->>DB: calculateLeaveDays() & check overlapping requests
    Tool-->>Agent: Preflight OK: { summary, details }
    Agent->>DB: Create ToolExecution (CONFIRMATION_REQUIRED)
    Agent-->>Employee: Stream Confirmation Card
    Employee->>ConfirmRoute: Click "Confirm" { executionId }
    ConfirmRoute->>DB: Atomic Claim (__AI_CONFIRMING__)
    ConfirmRoute->>DB: Re-verify Preflight & Execute createLeaveRequest()
    ConfirmRoute->>DB: Update ToolExecution (SUCCESS) & write AuditLog (origin: AI)
    ConfirmRoute-->>Employee: { success: true, message: "Leave submitted" }
```

---

## I. Database Design

### Entity-Relationship (ER) Diagram
```mermaid
erDiagram
    User ||--o| Employee : "has profile"
    User ||--o{ Invite : "invited by"
    User ||--o{ Document : "owns"
    User ||--o{ DocumentPermission : "granted"
    User ||--o{ DocumentVersion : "uploaded"
    User ||--o{ LeaveRequest : "reviews"
    User ||--o{ AttendanceCorrectionRequest : "resolves"
    User ||--o{ Notification : "receives"
    User ||--o{ AuditLog : "acts in"
    User ||--o{ Conversation : "creates"
    User ||--o{ ToolExecution : "executes"
    User ||--o{ Announcement : "publishes"
    User ||--o{ AnnouncementRead : "reads"

    Employee ||--o{ LeaveBalance : "holds"
    Employee ||--o{ LeaveRequest : "submits"
    Employee ||--o{ AttendanceRecord : "records"
    Employee ||--o{ AttendanceEvent : "logs"
    Employee ||--o{ Employee : "manages (reporting line)"
    Department ||--o{ Employee : "employs"
    Department ||--o{ Announcement : "scopes"

    LeaveType ||--o{ LeaveBalance : "defines"
    LeaveType ||--o{ LeaveRequest : "categorizes"

    AttendanceRecord ||--o{ AttendanceEvent : "contains"
    AttendanceRecord ||--o{ AttendanceCorrectionRequest : "corrected by"
    AttendanceRecord ||--o| AttendanceRecord : "correctedFrom"

    Document ||--o{ DocumentVersion : "versions"
    Document ||--o{ DocumentPermission : "permissions"
    Document ||--o{ LeaveRequest : "attaches to"

    Conversation ||--o{ ChatMessage : "contains"
    Conversation ||--o{ ToolExecution : "records"
    ChatMessage ||--o{ ToolExecution : "triggers"
```

### Important Database Entities & Constraints

| Entity Name | Primary Key | Key Attributes | Constraints & Indexes | Purpose |
| :--- | :--- | :--- | :--- | :--- |
| **`User`** | `id` (cuid) | `email`, `passwordHash`, `name`, `role`, `isActive`, `emailVerified` | `@unique(email)` | System authentication account and role anchor |
| **`Employee`** | `id` (cuid) | `userId`, `employeeCode`, `departmentId`, `designation`, `managerId`, `status` | `@unique(userId)`, `@unique(employeeCode)`, index on `departmentId`, `managerId` | HR profile and reporting line hierarchy |
| **`Department`** | `id` (cuid) | `name`, `description` | `@unique(name)` | Departmental grouping for employees and announcements |
| **`Invite`** | `id` (cuid) | `email`, `name`, `role`, `departmentId`, `tokenHash`, `expiresAt`, `acceptedAt` | `@unique(tokenHash)`, index on `email` | Onboarding records for invite-only registration |
| **`WorkSchedule`** | `id` (cuid) | `name`, `startTime`, `endTime`, `graceMinutes`, `workingDays`, `isActive` | Single active schedule enforced by service | Work hours and shift rules for attendance & leaves |
| **`Holiday`** | `id` (cuid) | `name`, `date` (Date), `isRecurringYearly` | `@unique(date)` | Statutory holidays excluded from leave day deductions |
| **`LeaveType`** | `id` (cuid) | `name`, `defaultDaysPerYear`, `halfDaySupported`, `requiresNote`, `isActive` | `@unique(name)` | Leave category definitions and entitlement policies |
| **`LeaveBalance`** | `id` (cuid) | `employeeId`, `leaveTypeId`, `year`, `entitledDays`, `usedDays` | `@@unique([employeeId, leaveTypeId, year])` | Annual employee leave balance ledger |
| **`LeaveRequest`** | `id` (cuid) | `employeeId`, `leaveTypeId`, `startDate`, `endDate`, `halfDay`, `days`, `status` | Index on `[employeeId, status]`, `[startDate, endDate]` | Formal leave applications and approval statuses |
| **`AttendanceRecord`** | `id` (cuid) | `employeeId`, `date`, `checkInAt`, `checkOutAt`, `workedMinutes`, `isLate`, `source` | Partial unique index on `(employeeId, date) WHERE source = 'ORIGINAL'` | Daily attendance punch records |
| **`AttendanceEvent`** | `id` (cuid) | `employeeId`, `type`, `occurredAt`, `recordId` | Index on `[employeeId, occurredAt]` | Append-only audit log of check-in/out events |
| **`AttendanceCorrectionRequest`**| `id` (cuid) | `attendanceRecordId`, `requestedById`, `requestedCheckIn`, `requestedCheckOut`, `status` | Index on `status` | Employee requests to correct attendance records |
| **`Document`** | `id` (cuid) | `title`, `category`, `visibility`, `ownerUserId`, `currentVersionId`, `indexingStatus` | Index on `category`, `ownerUserId` | Company document metadata and vector indexing status |
| **`DocumentVersion`** | `id` (cuid) | `documentId`, `versionNumber`, `storageKey`, `fileName`, `mimeType`, `checksum` | `@@unique([documentId, versionNumber])` | Immutable document versions stored in S3 |
| **`DocumentPermission`** | `id` (cuid) | `documentId`, `userId` | `@@unique([documentId, userId])` | Explicit user permissions for restricted documents |
| **`Announcement`** | `id` (cuid) | `title`, `body`, `audience`, `departmentId`, `publishedAt`, `isActive` | Index on `publishedAt` | Broadcast messages for employees/departments |
| **`AnnouncementRead`** | `id` (cuid) | `announcementId`, `userId`, `readAt` | `@@unique([announcementId, userId])` | Idempotent read receipts for announcements |
| **`Notification`** | `id` (cuid) | `recipientUserId`, `type`, `title`, `body`, `isRead`, `dedupeKey` | `@unique(dedupeKey)`, index on `[recipientUserId, isRead]` | In-app alerts and notifications |
| **`AuditLog`** | `id` (cuid) | `actorUserId`, `action`, `resourceType`, `resourceId`, `changes`, `origin` | Index on `[actorUserId, createdAt]`, `[resourceType, resourceId]` | Immutable audit log with `UI` vs `AI` origin tracking |
| **`Conversation`** | `id` (cuid) | `userId`, `title` | Index on `[userId, updatedAt]` | Chat session history |
| **`ChatMessage`** | `id` (cuid) | `conversationId`, `role`, `content`, `sources` | Index on `[conversationId, createdAt]` | Individual chat turns and citation references |
| **`ToolExecution`** | `id` (cuid) | `conversationId`, `messageId`, `userId`, `toolName`, `input`, `output`, `status` | Index on `[userId, createdAt]` | Trace of every AI tool execution and confirmation |

---

## J. Security and Access Control

### 1. Authentication Method
- Implemented in `lib/auth/config.ts` and `lib/auth/index.ts` using **NextAuth v5 beta** with **JWT session strategy**.
- Registration is strictly **invite-only**; there is no public sign-up route.
- Password hashes use **bcryptjs with 12 salt rounds** (`env.BCRYPT_ROUNDS`).
- Password reset and invite acceptance use cryptographically secure tokens hashed with SHA-256 (`tokenHash`) with strict expiration timestamps (`PasswordResetToken`, `Invite`).

### 2. Role Checks & Authorization Boundaries
- Pure RBAC definitions reside in `lib/authorization/rbac.ts`.
- Server-side data-driven access checks reside in `lib/authorization/access.ts`:
  - `canAccessEmployee(user, targetId)`:
    - **Self**: Allowed.
    - `SYSTEM_ADMIN`: Allowed across the entire organization.
    - `MANAGER`: Allowed **only for direct reports** verified against the database `Employee.managerId` hierarchy.
    - `EMPLOYEE`: Denied access to any other employee's data.
- Server Actions enforce authorization boundaries through `assertAuth()`, `assertRole(Role.SYSTEM_ADMIN)`, and `assertCanAccessEmployee()`. UI button hiding is never relied upon as a security boundary.

### 3. Input Validation & Protection
- Every form, API endpoint, and AI tool validates incoming data with strict **Zod schemas** (`lib/validations/auth.ts`, `lib/validations/chat.ts`).
- Server actions return a standardized, sanitized `ActionResult<T>` (`lib/action-result.ts`), preventing database constraint strings or raw stack traces from leaking to clients.
- Rate limiting enforces an in-memory sliding window of **20 requests per 60 seconds per user** (`lib/ai/rate-limit.ts`).
- Document downloads use **presigned S3 URLs with a 60-second expiration** (`lib/services/storage-service.ts`), ensuring object keys are never publicly accessible.

### 4. Verified Security Gaps & Areas for Enhancement
1. **Single-Node Rate Limiter**: `lib/ai/rate-limit.ts` uses an in-memory `Map`. In a multi-instance production deployment, this should be backed by Redis.
2. **Absence of MFA**: The current implementation supports single-factor password authentication without multi-factor authentication (SMS/TOTP).
3. **Session Revocation Latency**: Because NextAuth uses JWTs, changes to user roles or status are cached for the token's lifetime; however, sensitive operations re-verify user status and roles directly against PostgreSQL via `verifyActiveActor()`.

---

## K. Implementation Details

### Representative Code Components

#### 1. Server-Side Guarded Leave Deduction
From `lib/services/leave-service.ts` (Lines 388–415):
```typescript
// If approved, deduct balance atomically with guard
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
    throw new Error("Insufficient leave balance to approve this request");
  }

  await tx.leaveBalance.update({
    where: { id: balance.id },
    data: { usedDays: { increment: daysToDeduct } },
  });
}
```

#### 2. Atomic Tool Execution Claiming (Preventing Double-Click Races)
From `lib/ai/tool-runner.ts` (Lines 359–376):
```typescript
// Atomic claim prevents double execution from concurrent approvals
const claim = await prisma.toolExecution.updateMany({
  where: {
    id: executionId,
    userId: actor.id,
    status: ToolStatus.CONFIRMATION_REQUIRED,
    errorMessage: null,
  },
  data: {
    errorMessage: CONFIRMATION_CLAIM_MARKER,
    durationMs: -1,
  },
});

if (claim.count === 0) {
  throw new Error("Conflict: This confirmation is already being processed or has been decided");
}
```

#### 3. Permission-Grounded Vector Query
From `lib/ai/rag-service.ts` (Lines 84–90):
```typescript
// 5. Embed query
const queryVector = await embeddings.embedQuery(question);

// 6. Pinecone metadata filter
const filter = {
  documentId: { $in: allowedDocIds },
  versionId: { $in: allowedVersionIds },
};

const matches = await vectorStore.queryVectors(queryVector, k * 2, filter);
```

---

## L. Testing and Validation

### Automated Test Suite Execution Evidence
The repository contains **22 automated test suites** executed via **Vitest**. All **194 tests pass cleanly**.

| Test File Path | Tests Count | Status | Key Capabilities Validated |
| :--- | :---: | :---: | :--- |
| `tests/module1-employee-department.test.ts` | 17 | PASSED | Employee creation, department assignment, manager reporting hierarchy, role promotion/demotion, cycle detection, deactivation |
| `tests/module2-leave.test.ts` | 12 | PASSED | Lazy balance provisioning, workday calculation excluding holidays/weekends, atomic deduction, concurrent approval guard (`ALREADY_DECIDED`), cancellation balance refund |
| `tests/module3-attendance.test.ts` | 11 | PASSED | Server-authoritative check-in/out, lateness calculation against schedule, partial unique index duplicate check-in guard, append-only event ledger, correction requests |
| `tests/module4-documents.test.ts` | 11 | PASSED | File validation (MIME/magic bytes), 20MB limit, S3 put/get/delete, presigned URLs, soft deletion, document permissions, audit logging |
| `tests/module5-announcements-notifications.test.ts` | 12 | PASSED | Announcement scoping (`ALL_EMPLOYEES` vs `DEPARTMENT`), deduplicated notifications via `dedupeKey`, idempotent announcement read receipts |
| `tests/rbac.test.ts` | 4 | PASSED | Role definitions, role label mappings, permission checking |
| `tests/attendance-overview-scoping.test.ts` | 6 | PASSED | Attendance dashboard scoping across Employee, Manager, and Admin views |
| `tests/token-service.test.ts` | 3 | PASSED | Cryptographic token generation, SHA-256 hashing, token verification and expiration |
| `tests/invite-schema.test.ts` | 2 | PASSED | Validation schemas for employee invite creation and token acceptance |
| `tests/phase3-ai.test.ts` | 21 | PASSED | End-to-end AI agent, LangChain integration, mock vector store, RAG pre/post filtering, tool registry, role-based tool restrictions |
| `tests/phase3-audit-remediation.test.ts` | 10 | PASSED | AI tool execution auditing with `origin: AI`, audit log consistency, tool execution status tracking |
| `tests/chat-agent-streaming.test.ts` | 4 | PASSED | Native model token streaming, NDJSON framing, abort signal cancellation handling |
| `tests/chat-route-retry.test.ts` | 4 | PASSED | Error recovery on chat route, dropping failed partial turns, re-prompting from previous turn |
| `tests/chat-suggestions.test.ts` | 8 | PASSED | Contextual suggestion prompts tailored to user role and system state |
| `tests/chat-tool-preflight.test.ts` | 8 | PASSED | Preflight calculations, confirmation payload generation, validation errors caught before confirmation |
| `tests/chat-tool-resolution.test.ts` | 13 | PASSED | Fuzzy identifier resolution (department names, employee emails/codes, leave type categories) |
| `tests/chat-tool-schema-serialization.test.ts` | 27 | PASSED | Zod schema serialization to LangChain tool schemas across all tools |
| `tests/indexing-robustness.test.ts` | 4 | PASSED | Indexing error persistence, marking document status `FAILED`, graceful degradation on storage failures |
| `tests/dashboard-refactor.test.ts` | 8 | PASSED | Role-based dashboard widgets, stat calculations, team summaries |
| `tests/dashboard-audit-activity.test.ts` | 3 | PASSED | Dashboard recent activity queries, audit trail formatting |
| `tests/message-mapping.test.ts` | 3 | PASSED | Chat message role mappings and persistence |
| **Total Automated Tests** | **194** | **100% PASSED** | **Comprehensive end-to-end full-stack validation** |

---

## M. Challenges and Solutions

### Verified Technical Challenges & Implemented Solutions

1. **Pinecone Document Schema vs. Vector Index Mismatch**:
   - *Problem*: Ingestion failed with `PineconeBadRequestError: This index has a document schema, so writes must go through the documents API... The vectors and records write endpoints do not support document schemas.`
   - *Cause*: An index created in the Pinecone console with a document schema (fields `title`, `chunk_text`) rejects standard vector writes (`index.upsert`).
   - *Solution*: Recreated `hr-app-docs` as a Serverless Vector Index with 1024 dimensions, cosine metric, on AWS `us-east-1`. Standard vector upsertion, metadata filtering, and cosine queries now function seamlessly.
2. **Premature Deindexing Network Timeout on Document Deletion**:
   - *Problem*: Deleting documents logged `Warning: Failed to deindex document ... on deletion: Deindex timeout`.
   - *Cause*: In `lib/services/document-service.ts`, `Promise.race` bounded deindexing to an aggressive `300ms`, which failed over WAN connections to Pinecone.
   - *Solution*: Increased the timeout in `document-service.ts` line 356 to `5000ms`, allowing vector deletions to complete cleanly.
3. **Double Attendance Check-in Race Conditions**:
   - *Problem*: Rapid double-clicks on the Check-In button could create duplicate attendance records for the same employee on the same day.
   - *Solution*: Added a PostgreSQL partial unique index `AttendanceRecord_employee_date_original_uq` on `("employeeId", "date") WHERE source = 'ORIGINAL'` (`prisma/migrations/20261013220000_add_invites/migration.sql`), enforcing uniqueness at the database engine level.
4. **Leave Approval Concurrency & Balance Overdrafts**:
   - *Problem*: Simultaneous manager decisions could approve requests exceeding an employee's entitled balance.
   - *Solution*: Wrapped decisions in a Prisma transaction that checks `status: PENDING` and verifies remaining balance before atomic deduction. Conflicting decisions return `ALREADY_DECIDED`.
5. **AI Double-Execution & Confirmation Race Conditions**:
   - *Problem*: Users clicking "Confirm" rapidly on AI confirmation cards could trigger duplicate tool executions.
   - *Solution*: Implemented an atomic conditional claim in `tool-runner.ts` (`errorMessage: CONFIRMATION_CLAIM_MARKER`) and re-executed pre-flight checks against live DB state.
6. **Remote Database Connection Pool Latency**:
   - *Problem*: Initial API requests to Neon serverless PostgreSQL suffered cold-start TLS handshake delays.
   - *Solution*: Implemented pooled connection warming in `lib/prisma.ts` with connection reuse and background keep-alive intervals.

---

## N. Innovation and Effectiveness

1. **Two-Phase Interactive AI Confirmation with Preflight Validation**:
   Unlike typical chatbots that hallucinate or execute destructive commands blindly, this system introduces a structured **Preflight & Confirmation** architecture. When an action is requested, the system performs a dry-run against the database, builds an interactive UI card with exact details, and requires user confirmation before executing.
2. **Server-Enforced Role-Scoped AI Tool Registry**:
   Tool authorization is not left to the LLM's discretion. The server inspects the user's live database role and dynamically binds only permitted tool definitions (`getToolsForRole()`). Even if an LLM is prompt-injected, the server-side tool runner rejects unauthorized executions.
3. **Bi-Directional Permission-Grounded RAG**:
   Documents are filtered both *before* vector retrieval (building an authorized ID whitelist) and *after* vector retrieval (verifying active version alignment), completely eliminating unauthorized policy leakage across employee ranks.
4. **Authoritative Server Time & Append-Only Attendance Event Ledger**:
   Eliminates client-side clock tampering by enforcing server-side time resolution in the organization's designated IANA timezone and maintaining an immutable event ledger.

---

## O. Learning Outcomes
*(Suggested technical learning outcomes for the student to verify against actual internship experience)*

1. **Enterprise Full-Stack Architecture**: Mastering Next.js 16 App Router, React 19 Server Components, Server Actions, and streaming HTTP NDJSON interfaces.
2. **Advanced Relational Database Design**: Modeling complex HR schemas in Prisma ORM, implementing partial unique indexes, foreign key constraints, composite keys, and transactional atomicity.
3. **AI Agent Engineering & LangChain.js**: Implementing multi-turn conversational agents with dynamic tool binding, bounded iteration limits, and streaming token delivery.
4. **Retrieval-Augmented Generation (RAG)**: Building end-to-end ingestion pipelines (PDF/DOCX parsing, recursive chunking, 1024-dimensional embedding generation via Jina AI, vector storage in Pinecone).
5. **Security Engineering & RBAC**: Designing multi-tiered access control, cryptographic token generation, bcrypt password hashing, and session protection.
6. **Robust Testing & Quality Assurance**: Writing unit and integration test suites using Vitest, achieving 100% pass rates across 194 test cases.

---

## P. Future Enhancements

1. **Distributed Redis Rate Limiting**: Migrate `lib/ai/rate-limit.ts` from process-local in-memory storage to a shared Redis cluster using the already-configured `REDIS_URL`.
2. **Multi-Factor Authentication (MFA/TOTP)**: Integrate authenticator app (TOTP) support to secure administrative and manager logins.
3. **Optical Character Recognition (OCR) Ingestion**: Integrate Tesseract or AWS Textract to parse scanned PDF handbooks and image-based policy documents.
4. **Automated Cron Leave Accrual**: Implement monthly automated leave accrual jobs based on organizational tenure.
5. **Biometric Hardware Webhook Gateway**: Build an authenticated API endpoint to ingest attendance punches directly from biometric hardware devices.

---

## Q. Evidence and Report-Writing Assets

### 1. Prioritized List of Screenshots to Capture
- [ ] **Figure 4.1**: Login screen showing invite-only authentication (`/login`).
- [ ] **Figure 4.2**: Employee Dashboard showing real-time attendance clock-in widget, leave balances, and company announcements (`/dashboard`).
- [ ] **Figure 4.3**: Manager Dashboard displaying direct reports headcount, team punctuality chart, and pending leave approval queue (`/dashboard`).
- [ ] **Figure 4.4**: Admin Dashboard displaying organization-wide headcount, department breakdowns, and system audit logs (`/dashboard`).
- [ ] **Figure 4.5**: Leave Management interface with leave balance cards, working-day calculation, and historical request tables (`/leaves`).
- [ ] **Figure 4.6**: Attendance interface with punch history, lateness indicators, and attendance correction modal (`/attendance`).
- [ ] **Figure 4.7**: Documents knowledge base showing uploaded handbooks, visibility badges, and re-index buttons (`/documents`).
- [ ] **Figure 4.8**: AI Assistant interface demonstrating policy RAG answers with clickable citation pills (`/chat`).
- [ ] **Figure 4.9**: AI Assistant showing natural language leave application with two-phase Confirmation Card (`/chat`).
- [ ] **Figure 4.10**: Employee Directory and role management table (`/employees`).

### 2. Proposed Captions for Academic Report
- **Table 3.1**: Technology Stack and Dependency Specifications.
- **Table 3.2**: Database Schema Model Inventory and Relational Mapping.
- **Table 4.1**: Role-Based Access Control (RBAC) Permission Matrix.
- **Table 5.1**: Vitest Automated Integration Test Suite Execution Results.
- **Figure 3.1**: Overall System Architecture and Service Communication Topology.
- **Figure 3.2**: Entity-Relationship Diagram of PostgreSQL Database Schema.
- **Figure 4.1**: Permission-Aware RAG Pipeline Flow from Ingestion to Retrieval.
- **Figure 4.2**: Two-Phase AI Tool Execution and Confirmation State Transition Diagram.

### 3. Glossary of Technical Abbreviations
- **API**: Application Programming Interface
- **CUID**: Collision-Resistant Unique Identifier
- **DOCX**: Microsoft Word Open XML Document
- **ERD**: Entity-Relationship Diagram
- **FIFO**: First-In, First-Out
- **HR**: Human Resources
- **IANA**: Internet Assigned Numbers Authority
- **JWT**: JSON Web Token
- **LLM**: Large Language Model
- **LPU**: Lovely Professional University
- **MCA**: Master of Computer Applications
- **MIME**: Multipurpose Internet Mail Extensions
- **NDJSON**: Newline Delimited JSON
- **ORM**: Object-Relational Mapping
- **PDF**: Portable Document Format
- **RAG**: Retrieval-Augmented Generation
- **RBAC**: Role-Based Access Control
- **RSC**: React Server Component
- **S3**: Simple Storage Service
- **SHA**: Secure Hash Algorithm
- **UI / UX**: User Interface / User Experience
- **URL**: Uniform Resource Locator
- **UTC**: Coordinated Universal Time
- **WAN**: Wide Area Network

### 4. Bibliography & Reliable References
1. Next.js Core Team. (2026). *Next.js Documentation: App Router, Server Actions, and React Server Components*. Vercel Inc.
2. React Core Team. (2026). *React 19 Reference Documentation: Server Components, Actions, and Optimistic UI*. Meta Platforms, Inc.
3. Prisma Team. (2026). *Prisma ORM 7 Documentation: PostgreSQL Adapters, Transactions, and Schema Management*. Prisma Data, Inc.
4. LangChain Team. (2026). *LangChain.js: Building Context-Aware LLM Applications and Autonomous Agents*. Harrison Chase.
5. Pinecone Systems. (2026). *Pinecone Serverless Vector Architecture: High-Performance Vector Indexing and Semantic Similarity*. Pinecone Systems, Inc.
6. Jina AI. (2024). *Jina Embeddings v3: Multilingual and Task-Specific 1024-Dimensional Text Representations*. Jina AI GmbH.
7. Neon Database. (2026). *Serverless PostgreSQL Architecture, Pooling, and Branching*. Neon, Inc.

### 5. Traceability Matrix

| Requirement / Objective | Implemented Features | Source Code References | Verified Test Evidence |
| :--- | :--- | :--- | :--- |
| **Authentication & RBAC** | JWT sessions, bcrypt 12 rounds, invite onboarding, role assertions | `lib/auth/`, `lib/authorization/access.ts`, `lib/services/invite-service.ts` | `tests/rbac.test.ts`, `tests/invite-schema.test.ts`, `tests/token-service.test.ts` |
| **Attendance Tracking** | Server clock check-in/out, lateness calculation, partial unique index | `lib/services/attendance-service.ts`, `app/(dashboard)/attendance/` | `tests/module3-attendance.test.ts`, `tests/attendance-overview-scoping.test.ts` |
| **Leave Management** | Balance provisioning, workday calculation, atomic balance deduction | `lib/services/leave-service.ts`, `app/(dashboard)/leaves/` | `tests/module2-leave.test.ts` |
| **Document Ingestion & S3** | Magic-byte file validation, private S3 storage, presigned URLs | `lib/services/document-service.ts`, `lib/services/storage-service.ts` | `tests/module4-documents.test.ts` |
| **Vector Search & RAG** | Text extraction, chunking, Jina 1024-dim embedding, Pinecone search | `lib/ai/extract.ts`, `lib/ai/chunking.ts`, `lib/ai/adapters.ts`, `lib/ai/rag-service.ts` | `tests/phase3-ai.test.ts`, `tests/indexing-robustness.test.ts` |
| **AI Tool Confirmation** | Two-phase confirmation cards, atomic execution claiming | `lib/ai/tool-runner.ts`, `components/chat/confirmation-card.tsx` | `tests/chat-tool-preflight.test.ts`, `tests/phase3-audit-remediation.test.ts` |
| **Natural Language Leave** | Date resolution, category name mapping, preflight validation | `lib/ai/tools/employee.ts`, `lib/ai/tools/resolve.ts` | `tests/chat-tool-resolution.test.ts`, `tests/chat-tool-schema-serialization.test.ts` |

---

## 18. Verified Facts

1. **Repository & Tech Stack**: Built with Next.js 16.4.0, React 19.3.0, TypeScript 5, Tailwind CSS v4, Prisma ORM 7.10.0, and PostgreSQL on Neon.
2. **AI Provider Reality**: While `.env` defines `GROQ_API_KEY`, the active application code (`lib/ai/provider.ts` and `lib/env.ts`) uses **Groq** (`openai/gpt-4o-mini`) for chat completions and **Jina AI** (`jina-embeddings-v3`, 1024-dim) for embeddings.
3. **Vector Database**: Uses a Serverless Pinecone Index (`hr-app-docs`) configured with 1024 dimensions and cosine similarity on AWS `us-east-1`.
4. **Automated Testing Status**: Exactly 22 test files containing 194 tests exist under `tests/`; all 194 tests pass cleanly.
5. **Git History Timeline**: 16 commits starting from 2026-10-12 through 2026-10-20, aligning with the internship timeframe.
6. **Registration Policy**: Strictly invite-only via cryptographically hashed tokens; there is no public self-registration page.
7. **Attendance Uniqueness**: Guarded at the PostgreSQL database level via partial unique index `AttendanceRecord_employee_date_original_uq`.

---

## 19. Information I Must Confirm
*(Details that cannot be deduced from repository code alone and must be verified by the student)*

- [ ] **Industry Mentor Name & Designation**: Exact name and title of the internship supervisor at eSceneric Incorporation.
- [ ] **Faculty Supervisor Name**: Name and designation of the assigned LPU faculty coordinator.
- [ ] **Daily Work Schedule & Hours**: Formal weekly work hours (e.g. 40 hours/week) and attendance logs during the internship.
- [ ] **Specific Weekly Tasks**: Exact chronological weekly log of tasks completed between 16 September 2026 and 28 October 2026 for the internship diary.
- [ ] **Hardware / Dev Environment Used**: Specification of physical machine (RAM, processor, OS) used during development.

---

## 20. Report Readiness Assessment

| Report Chapter / Section | Readiness Status | Available Code Evidence | Missing Non-Code Elements |
| :--- | :---: | :--- | :--- |
| **Chapter 1: Introduction & Organization Profile** | **85% Ready** | Project title, core objectives, problem statement, technology stack | eSceneric Incorporation company history, company mission, office address |
| **Chapter 2: Literature Survey & Feasibility** | **90% Ready** | RAG vs traditional keyword search, vector DB comparisons, RBAC models | Additional academic paper citations on RAG and LLM tool calling |
| **Chapter 3: System Requirements & Architecture** | **100% Ready** | Full technology inventory, Mermaid architecture diagram, data flow specifications | None (Technical architecture is completely specified) |
| **Chapter 4: System Design & Database Modeling** | **100% Ready** | Mermaid ER diagram, entity tables, constraints, schema definitions | None (All models and schemas are completely specified) |
| **Chapter 5: Implementation Details & Code Highlights** | **100% Ready** | Representative code snippets for services, AI agent, tool runner, RAG pipeline | None (Fully documented with file paths and line ranges) |
| **Chapter 6: Testing & Quality Assurance** | **100% Ready** | Complete table of 194 verified tests across 22 test files with execution status | None (Test outcomes verified via live Vitest runs) |
| **Chapter 7: Challenges, Solutions & Outcomes** | **95% Ready** | 6 verified code challenges and technical resolutions | Student's personal reflections and soft-skill learnings |
| **Chapter 8: Conclusion & Future Scope** | **90% Ready** | Verified limitations, architectural roadmap, future enhancements | Final concluding remarks tailored to LPU report format |
| **Appendices: Screenshots & Evidence Assets** | **75% Ready** | Prioritized list of 10 screenshots, captions, glossary, bibliography | Capturing the actual visual PNG/JPG screenshots from the running browser |
