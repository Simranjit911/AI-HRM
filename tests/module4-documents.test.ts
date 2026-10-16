import { describe, it, expect, vi, beforeEach } from "vitest";
import { DocumentVisibility, Role } from "@prisma/client";
import {
  validateDocumentFile,
  computeChecksum,
  canAccessDocument,
  uploadDocument,
  softDeleteDocument,
} from "@/lib/services/document-service";
import * as storageService from "@/lib/services/storage-service";
import { prisma } from "@/lib/prisma";

vi.mock("@/lib/services/storage-service", () => ({
  putObject: vi.fn(),
  getPresignedDownloadUrl: vi.fn().mockResolvedValue("https://s3.example.com/download?sig=xyz"),
  deleteObject: vi.fn(),
}));

vi.mock("@/lib/prisma", () => {
  const mockPrisma = {
    document: {
      findUnique: vi.fn(),
      findMany: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
    documentVersion: {
      create: vi.fn(),
    },
    documentPermission: {
      findUnique: vi.fn(),
      create: vi.fn(),
    },
    auditLog: {
      create: vi.fn(),
    },
    $transaction: vi.fn((callback) => callback(mockPrisma)),
  };
  return { prisma: mockPrisma, default: mockPrisma };
});

describe("Module 4 — Documents & Storage", () => {
  const adminActor = { id: "u-admin", role: Role.SYSTEM_ADMIN };
  const managerActor = { id: "u-mgr", role: Role.MANAGER };
  const employeeActor = { id: "u-emp", role: Role.EMPLOYEE };
  const otherEmployeeActor = { id: "u-other", role: Role.EMPLOYEE };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("File Validation & Security", () => {
    it("rejects files larger than 20 MB", () => {
      const largeSize = 21 * 1024 * 1024;
      expect(() =>
        validateDocumentFile({
          name: "large.pdf",
          type: "application/pdf",
          size: largeSize,
          buffer: Buffer.from("%PDF-1.4"),
        })
      ).toThrow("File exceeds maximum permitted size of 20 MB");
    });

    it("rejects unauthorized file extensions (e.g. .exe, .js)", () => {
      expect(() =>
        validateDocumentFile({
          name: "script.js",
          type: "application/javascript",
          size: 100,
          buffer: Buffer.from("console.log('test')"),
        })
      ).toThrow("Unsupported file extension '.js'");
    });

    it("rejects invalid PDF lacking %PDF magic bytes", () => {
      expect(() =>
        validateDocumentFile({
          name: "fake.pdf",
          type: "application/pdf",
          size: 100,
          buffer: Buffer.from("Not a real PDF"),
        })
      ).toThrow("File content is not a valid PDF document");
    });

    it("accepts valid PDF document and computes SHA-256 checksum", () => {
      const validPdfBuffer = Buffer.from("%PDF-1.5 test document content");
      const { mimeType } = validateDocumentFile({
        name: "handbook.pdf",
        type: "application/pdf",
        size: validPdfBuffer.length,
        buffer: validPdfBuffer,
      });
      expect(mimeType).toBe("application/pdf");

      const checksum = computeChecksum(validPdfBuffer);
      expect(checksum).toHaveLength(64);
    });
  });

  describe("Access Control Matrix (canAccessDocument)", () => {
    const baseDoc = {
      id: "doc-1",
      ownerUserId: "u-mgr",
      isActive: true,
    };

    it("denies access to inactive (soft-deleted) documents for everyone", async () => {
      const allowed = await canAccessDocument(adminActor, {
        ...baseDoc,
        isActive: false,
        visibility: DocumentVisibility.ALL_EMPLOYEES,
      });
      expect(allowed).toBe(false);
    });

    it("allows SYSTEM_ADMIN to access any active document", async () => {
      const allowed = await canAccessDocument(adminActor, {
        ...baseDoc,
        visibility: DocumentVisibility.RESTRICTED,
      });
      expect(allowed).toBe(true);
    });

    it("allows ALL_EMPLOYEES visibility documents to all active users", async () => {
      const allowed = await canAccessDocument(employeeActor, {
        ...baseDoc,
        visibility: DocumentVisibility.ALL_EMPLOYEES,
      });
      expect(allowed).toBe(true);
    });

    it("restricts MANAGERS_ADMINS documents from standard employees", async () => {
      const empAllowed = await canAccessDocument(employeeActor, {
        ...baseDoc,
        visibility: DocumentVisibility.MANAGERS_ADMINS,
      });
      expect(empAllowed).toBe(false);

      const mgrAllowed = await canAccessDocument(managerActor, {
        ...baseDoc,
        visibility: DocumentVisibility.MANAGERS_ADMINS,
      });
      expect(mgrAllowed).toBe(true);
    });

    it("enforces RESTRICTED visibility using database DocumentPermission check", async () => {
      vi.mocked(prisma.documentPermission.findUnique).mockResolvedValueOnce({
        id: "perm-1",
        documentId: "doc-1",
        userId: employeeActor.id,
        createdAt: new Date(),
      });

      const granted = await canAccessDocument(employeeActor, {
        ...baseDoc,
        visibility: DocumentVisibility.RESTRICTED,
      });
      expect(granted).toBe(true);

      vi.mocked(prisma.documentPermission.findUnique).mockResolvedValueOnce(null);

      const denied = await canAccessDocument(otherEmployeeActor, {
        ...baseDoc,
        visibility: DocumentVisibility.RESTRICTED,
      });
      expect(denied).toBe(false);
    });
  });

  describe("Upload & Orphan Storage Cleanup", () => {
    it("cleans up uploaded S3 object if database transaction fails", async () => {
      const validPdfBuffer = Buffer.from("%PDF-1.4 sample content");

      vi.mocked(prisma.document.create).mockRejectedValueOnce(
        new Error("Database connection timed out")
      );

      await expect(
        uploadDocument(adminActor, {
          file: {
            name: "policy.pdf",
            type: "application/pdf",
            size: validPdfBuffer.length,
            buffer: validPdfBuffer,
          },
          title: "Safety Policy",
          category: "Health & Safety",
        })
      ).rejects.toThrow("Database connection timed out");

      expect(storageService.deleteObject).toHaveBeenCalledWith(
        expect.stringContaining("documents/")
      );
    });
  });

  describe("Soft Deletion", () => {
    it("sets isActive to false and writes audit log", async () => {
      vi.mocked(prisma.document.findUnique).mockResolvedValueOnce({
        id: "doc-1",
        ownerUserId: adminActor.id,
        isActive: true,
        title: "Old Policy",
      } as any);

      vi.mocked(prisma.document.update).mockResolvedValueOnce({
        id: "doc-1",
        isActive: false,
      } as any);

      await softDeleteDocument(adminActor, "doc-1");

      expect(prisma.document.update).toHaveBeenCalledWith({
        where: { id: "doc-1" },
        data: { isActive: false },
      });
      expect(prisma.auditLog.create).toHaveBeenCalled();
    });
  });
});
