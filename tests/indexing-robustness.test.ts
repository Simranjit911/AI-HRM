import { describe, it, expect, vi, beforeEach } from "vitest";
import { DocumentIndexingStatus } from "@prisma/client";
import { indexDocument } from "@/lib/ai/indexing-service";
import { FakeEmbeddingsAdapter, FakeVectorStoreAdapter } from "@/lib/ai/adapters";
import { getObject } from "@/lib/services/storage-service";
import { prisma } from "@/lib/prisma";

const DOC_ID = "clv0document000000000001";
const V1_ID = "clv0version0000000000001";
const V2_ID = "clv0version0000000000002";

const fileBuffer = Buffer.from(
  "Company leave policy. Employees are entitled to 20 days of annual leave per calendar year.",
  "utf-8"
);

const baseDoc = {
  id: DOC_ID,
  title: "Leave Policy",
  category: "HR",
  isActive: true,
  currentVersionId: V1_ID,
  indexedVersionId: null,
  versions: [
    {
      id: V1_ID,
      fileName: "policy.txt",
      mimeType: "text/plain",
      sizeBytes: fileBuffer.length,
      storageKey: "documents/v1-policy.txt",
    },
  ],
};

vi.mock("@/lib/prisma", () => {
  const mockPrisma = {
    document: {
      findUnique: vi.fn(),
      findFirst: vi.fn(),
      update: vi.fn(),
      updateMany: vi.fn(),
    },
  };
  return { prisma: mockPrisma, default: mockPrisma };
});

vi.mock("@/lib/services/storage-service", () => ({
  getObject: vi.fn(),
}));

function makeAdapters() {
  return {
    embeddings: new FakeEmbeddingsAdapter(),
    vectorStore: new FakeVectorStoreAdapter(),
  };
}

describe("Indexing Pipeline Robustness", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("marks the document INDEXED when the indexed version is still current", async () => {
    vi.mocked(prisma.document.findUnique)
      .mockResolvedValueOnce(baseDoc as any)
      .mockResolvedValueOnce({ currentVersionId: V1_ID } as any);
    vi.mocked(getObject).mockResolvedValue(fileBuffer);
    vi.mocked(prisma.document.update).mockResolvedValue({} as any);

    const result = await indexDocument(DOC_ID, makeAdapters());

    expect(result.success).toBe(true);
    expect(result.chunksCount).toBeGreaterThan(0);
    expect(prisma.document.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          indexingStatus: DocumentIndexingStatus.INDEXED,
          indexedVersionId: V1_ID,
        }),
      })
    );
  });

  it("discards vectors and skips INDEXED when a newer version replaced it mid-run", async () => {
    vi.mocked(prisma.document.findUnique)
      .mockResolvedValueOnce(baseDoc as any)
      .mockResolvedValueOnce({ currentVersionId: V2_ID } as any);
    vi.mocked(getObject).mockResolvedValue(fileBuffer);
    vi.mocked(prisma.document.update).mockResolvedValue({} as any);

    const adapters = makeAdapters();
    const deleteSpy = vi.spyOn(adapters.vectorStore, "deleteByFilter");

    const result = await indexDocument(DOC_ID, adapters);

    expect(result).toEqual({ success: true, chunksCount: 0 });
    expect(deleteSpy).toHaveBeenCalledWith({
      documentId: DOC_ID,
      versionId: V1_ID,
    });
    expect(prisma.document.update).not.toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          indexingStatus: DocumentIndexingStatus.INDEXED,
        }),
      })
    );
  });

  it("persists FAILED status when extraction fails", async () => {
    vi.mocked(prisma.document.findUnique).mockResolvedValueOnce(baseDoc as any);
    vi.mocked(getObject).mockRejectedValue(new Error("S3 unavailable"));
    vi.mocked(prisma.document.update).mockResolvedValue({} as any);

    await expect(indexDocument(DOC_ID, makeAdapters())).rejects.toThrow("S3 unavailable");

    expect(prisma.document.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: { indexingStatus: DocumentIndexingStatus.FAILED },
      })
    );
  });

  it("still throws the original error when the FAILED status write also fails", async () => {
    vi.mocked(prisma.document.findUnique).mockResolvedValueOnce(baseDoc as any);
    vi.mocked(getObject).mockRejectedValue(new Error("original extraction error"));
    vi.mocked(prisma.document.update)
      .mockResolvedValueOnce({} as any)
      .mockRejectedValueOnce(new Error("database unavailable"));

    await expect(indexDocument(DOC_ID, makeAdapters())).rejects.toThrow(
      "original extraction error"
    );
  });
});
