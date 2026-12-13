import crypto from "crypto";
import { after } from "next/server";
import { DocumentVisibility, Prisma, Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { putObject, getPresignedDownloadUrl, deleteObject } from "./storage-service";
import { recordAudit } from "./audit-service";
import { indexDocument, deindexDocument } from "@/lib/ai/indexing-service";

export interface DocumentActor {
  id: string;
  role: Role;
  name?: string;
  email?: string;
}

export interface UploadDocumentInput {
  file: {
    name: string;
    type: string;
    size: number;
    buffer: Buffer | Uint8Array;
  };
  title: string;
  description?: string | null;
  category: string;
  tags?: string[];
  visibility?: DocumentVisibility;
  grantedUserIds?: string[];
}

export interface ReplaceDocumentInput {
  file: {
    name: string;
    type: string;
    size: number;
    buffer: Buffer | Uint8Array;
  };
}

const MAX_FILE_SIZE = 20 * 1024 * 1024; // 20 MB

const ALLOWED_MIME_TYPES = new Set([
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "text/plain",
]);

/**
 * Validates file MIME type, size, and magic bytes.
 */
export function validateDocumentFile(file: {
  name: string;
  type: string;
  size: number;
  buffer: Buffer | Uint8Array;
}) {
  if (file.size > MAX_FILE_SIZE) {
    throw new Error(`File exceeds maximum permitted size of 20 MB (${(file.size / (1024 * 1024)).toFixed(1)} MB)`);
  }

  const ext = file.name.split(".").pop()?.toLowerCase();
  const allowedExts = new Set(["pdf", "docx", "txt"]);
  if (!ext || !allowedExts.has(ext)) {
    throw new Error(`Unsupported file extension '.${ext}'. Only PDF, DOCX, and TXT files are permitted.`);
  }

  // Validate magic bytes
  const buf = Buffer.isBuffer(file.buffer) ? file.buffer : Buffer.from(file.buffer);

  if (ext === "pdf") {
    // %PDF magic bytes
    if (buf.length < 4 || buf.toString("utf-8", 0, 4) !== "%PDF") {
      throw new Error("File content is not a valid PDF document");
    }
  } else if (ext === "docx") {
    // PK\x03\x04 zip header
    if (buf.length < 4 || buf[0] !== 0x50 || buf[1] !== 0x4b || buf[2] !== 0x03 || buf[3] !== 0x04) {
      throw new Error("File content is not a valid DOCX document");
    }
  }

  let mimeType = file.type;
  if (!ALLOWED_MIME_TYPES.has(mimeType)) {
    if (ext === "pdf") mimeType = "application/pdf";
    else if (ext === "docx") mimeType = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
    else mimeType = "text/plain";
  }

  return { mimeType, buffer: buf };
}

/**
 * Calculates SHA-256 checksum of file buffer.
 */
export function computeChecksum(buffer: Buffer): string {
  return crypto.createHash("sha256").update(buffer).digest("hex");
}

/**
 * Verifies if user has permission to view/download a document.
 */
export async function canAccessDocument(
  user: { id: string; role: Role },
  document: {
    id: string;
    ownerUserId: string;
    visibility: DocumentVisibility;
    isActive: boolean;
  }
): Promise<boolean> {
  if (!document.isActive) {
    return false;
  }

  if (user.role === Role.SYSTEM_ADMIN || document.ownerUserId === user.id) {
    return true;
  }

  if (document.visibility === DocumentVisibility.ALL_EMPLOYEES) {
    return true;
  }

  if (document.visibility === DocumentVisibility.MANAGERS_ADMINS) {
    return user.role === Role.MANAGER;
  }

  if (document.visibility === DocumentVisibility.RESTRICTED) {
    const grant = await prisma.documentPermission.findUnique({
      where: {
        documentId_userId: {
          documentId: document.id,
          userId: user.id,
        },
      },
    });
    return !!grant;
  }

  return false;
}

/**
 * Schedules vector indexing after the current response finishes (Next.js `after`)
 * so serverless invocations outlive the upload response. Falls back to
 * fire-and-forget when called outside a request scope (scripts/tests).
 */
function scheduleIndexing(documentId: string, label: string) {
  const run = () =>
    indexDocument(documentId).catch((err) => {
      console.error(`[AI Indexing] ${label} trigger failed for ${documentId}:`, err);
    });

  try {
    after(() => run());
  } catch {
    void run();
  }
}

/**
 * Uploads a new document and initial version.
 * Rolls back S3 upload if database transaction fails.
 */
export async function uploadDocument(actor: DocumentActor, input: UploadDocumentInput) {
  const { mimeType, buffer } = validateDocumentFile(input.file);
  const checksum = computeChecksum(buffer);

  // Generate storage key
  const tempDocId = crypto.randomUUID();
  const safeFileName = input.file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
  const storageKey = `documents/${tempDocId}/v1-${safeFileName}`;

  // 1. Upload to private S3 bucket
  await putObject(storageKey, buffer, mimeType);

  try {
    // 2. Database transaction
    const result = await prisma.$transaction(async (tx) => {
      const doc = await tx.document.create({
        data: {
          id: tempDocId,
          title: input.title.trim(),
          description: input.description?.trim() || null,
          category: input.category.trim(),
          tags: input.tags || [],
          visibility: input.visibility ?? DocumentVisibility.ALL_EMPLOYEES,
          ownerUserId: actor.id,
          isActive: true,
        },
      });

      const version = await tx.documentVersion.create({
        data: {
          documentId: doc.id,
          versionNumber: 1,
          storageKey,
          fileName: input.file.name,
          mimeType,
          sizeBytes: buffer.length,
          checksum,
          uploadedById: actor.id,
        },
      });

      // Update currentVersionId
      const updatedDoc = await tx.document.update({
        where: { id: doc.id },
        data: { currentVersionId: version.id },
      });

      // If RESTRICTED visibility and grantedUserIds provided
      if (doc.visibility === DocumentVisibility.RESTRICTED && input.grantedUserIds) {
        for (const uid of input.grantedUserIds) {
          await tx.documentPermission.create({
            data: {
              documentId: doc.id,
              userId: uid,
            },
          });
        }
      }

      await recordAudit(
        {
          actorUserId: actor.id,
          action: "document.uploaded",
          resourceType: "Document",
          resourceId: doc.id,
          changes: { title: doc.title, category: doc.category, version: 1 },
        },
        tx
      );

      return { document: updatedDoc, version };
    });

    // Schedule indexing after the upload response (keeps serverless invocations alive)
    scheduleIndexing(result.document.id, "Upload");

    return result;
  } catch (error) {
    // 3. Cleanup orphaned S3 storage on database failure
    try {
      await deleteObject(storageKey);
    } catch (cleanupError) {
      console.error("Failed to clean up orphaned storage object:", cleanupError);
    }
    throw error;
  }
}

/**
 * Uploads a replacement version for an existing document.
 */
export async function replaceDocument(
  actor: DocumentActor,
  documentId: string,
  input: ReplaceDocumentInput
) {
  const doc = await prisma.document.findUnique({
    where: { id: documentId },
    include: { versions: { orderBy: { versionNumber: "desc" }, take: 1 } },
  });

  if (!doc || !doc.isActive) {
    throw new Error("Document not found");
  }

  const isOwner = doc.ownerUserId === actor.id;
  const isAdmin = actor.role === Role.SYSTEM_ADMIN;
  if (!isOwner && !isAdmin) {
    throw new Error("You do not have permission to replace this document");
  }

  const { mimeType, buffer } = validateDocumentFile(input.file);
  const checksum = computeChecksum(buffer);

  const nextVersionNumber = (doc.versions[0]?.versionNumber || 1) + 1;
  const safeFileName = input.file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
  const storageKey = `documents/${doc.id}/v${nextVersionNumber}-${safeFileName}`;

  // 1. Upload to S3
  await putObject(storageKey, buffer, mimeType);

  try {
    const result = await prisma.$transaction(async (tx) => {
      const version = await tx.documentVersion.create({
        data: {
          documentId: doc.id,
          versionNumber: nextVersionNumber,
          storageKey,
          fileName: input.file.name,
          mimeType,
          sizeBytes: buffer.length,
          checksum,
          uploadedById: actor.id,
        },
      });

      const updatedDoc = await tx.document.update({
        where: { id: doc.id },
        data: { currentVersionId: version.id },
      });

      await recordAudit(
        {
          actorUserId: actor.id,
          action: "document.version_replaced",
          resourceType: "Document",
          resourceId: doc.id,
          changes: { versionNumber: nextVersionNumber, fileName: input.file.name },
        },
        tx
      );

      return { document: updatedDoc, version };
    });

    // Schedule indexing after the replace response (keeps serverless invocations alive)
    scheduleIndexing(result.document.id, "Replace");

    return result;
  } catch (error) {
    try {
      await deleteObject(storageKey);
    } catch (cleanupError) {
      console.error("Failed to clean up orphaned storage object:", cleanupError);
    }
    throw error;
  }
}

/**
 * Soft deletes a document.
 */
export async function softDeleteDocument(actor: DocumentActor, documentId: string) {
  const doc = await prisma.document.findUnique({
    where: { id: documentId },
  });

  if (!doc || !doc.isActive) {
    throw new Error("Document not found");
  }

  const isOwner = doc.ownerUserId === actor.id;
  const isAdmin = actor.role === Role.SYSTEM_ADMIN;

  if (!isOwner && !isAdmin) {
    throw new Error("You do not have permission to delete this document");
  }

  // Deindex document vectors before marking inactive; bounded timeout ensures network/mock issues never block deletion
  try {
    await Promise.race([
      deindexDocument(documentId),
      new Promise((_, reject) => setTimeout(() => reject(new Error("Deindex timeout")), 5000)),
    ]);
  } catch (deindexErr) {
    console.warn(`Warning: Failed to deindex document ${documentId} on deletion: ${(deindexErr as Error)?.message || deindexErr}`);
  }

  const updated = await prisma.document.update({
    where: { id: documentId },
    data: { isActive: false },
  });

  await recordAudit({
    actorUserId: actor.id,
    action: "document.deleted",
    resourceType: "Document",
    resourceId: documentId,
    changes: { title: doc.title },
  });

  return updated;
}

/**
 * Lists documents authorized for the requesting user.
 */
export async function listDocuments(
  actor: DocumentActor,
  filters: { category?: string; search?: string } = {}
) {
  const where: Prisma.DocumentWhereInput = {
    isActive: true,
  };

  if (filters.category) {
    where.category = filters.category;
  }

  if (filters.search && filters.search.trim()) {
    const q = filters.search.trim();
    where.OR = [
      { title: { contains: q, mode: "insensitive" } },
      { description: { contains: q, mode: "insensitive" } },
      { tags: { has: q } },
    ];
  }

  // Role visibility scoping
  if (actor.role === Role.EMPLOYEE) {
    where.AND = [
      {
        OR: [
          { ownerUserId: actor.id },
          { visibility: DocumentVisibility.ALL_EMPLOYEES },
          {
            visibility: DocumentVisibility.RESTRICTED,
            permissions: { some: { userId: actor.id } },
          },
        ],
      },
    ];
  } else if (actor.role === Role.MANAGER) {
    where.AND = [
      {
        OR: [
          { ownerUserId: actor.id },
          { visibility: DocumentVisibility.ALL_EMPLOYEES },
          { visibility: DocumentVisibility.MANAGERS_ADMINS },
          {
            visibility: DocumentVisibility.RESTRICTED,
            permissions: { some: { userId: actor.id } },
          },
        ],
      },
    ];
  }

  const docs = await prisma.document.findMany({
    where,
    include: {
      owner: { select: { name: true, email: true } },
      versions: {
        orderBy: { versionNumber: "desc" },
        take: 1,
      },
    },
    orderBy: { updatedAt: "desc" },
  });

  return docs;
}

/**
 * Authorizes user access and generates a short-lived presigned download URL.
 */
export async function getDownloadUrl(actor: DocumentActor, documentId: string): Promise<string> {
  const doc = await prisma.document.findUnique({
    where: { id: documentId },
    include: {
      versions: { orderBy: { versionNumber: "desc" }, take: 1 },
    },
  });

  if (!doc || !doc.isActive) {
    throw new Error("Document not found");
  }

  const allowed = await canAccessDocument(actor, doc);
  if (!allowed) {
    throw new Error("Forbidden: You do not have permission to access or download this document");
  }

  const latestVersion = doc.versions[0];
  if (!latestVersion) {
    throw new Error("No available file version exists for this document");
  }

  // 60-second short-lived presigned URL
  return getPresignedDownloadUrl(latestVersion.storageKey, latestVersion.fileName, 60);
}

/**
 * Grants permission on a RESTRICTED document to a user. SYSTEM_ADMIN only.
 */
export async function grantDocumentPermission(
  actor: DocumentActor,
  documentId: string,
  targetUserId: string
) {
  if (actor.role !== Role.SYSTEM_ADMIN) {
    throw new Error("Only system administrators can grant document permissions");
  }

  const doc = await prisma.document.findUnique({ where: { id: documentId } });
  if (!doc || !doc.isActive) {
    throw new Error("Document not found");
  }

  const perm = await prisma.documentPermission.upsert({
    where: { documentId_userId: { documentId, userId: targetUserId } },
    create: { documentId, userId: targetUserId },
    update: {},
  });

  await recordAudit({
    actorUserId: actor.id,
    action: "document.permission_granted",
    resourceType: "Document",
    resourceId: documentId,
    changes: { grantedUserId: targetUserId },
  });

  return perm;
}

/**
 * Revokes permission on a document from a user. SYSTEM_ADMIN only.
 */
export async function revokeDocumentPermission(
  actor: DocumentActor,
  documentId: string,
  targetUserId: string
) {
  if (actor.role !== Role.SYSTEM_ADMIN) {
    throw new Error("Only system administrators can revoke document permissions");
  }

  await prisma.documentPermission.deleteMany({
    where: { documentId, userId: targetUserId },
  });

  await recordAudit({
    actorUserId: actor.id,
    action: "document.permission_revoked",
    resourceType: "Document",
    resourceId: documentId,
    changes: { revokedUserId: targetUserId },
  });

  return { success: true };
}
