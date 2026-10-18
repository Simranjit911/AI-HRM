import "server-only";
import { DocumentIndexingStatus, Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getObject } from "@/lib/services/storage-service";
import {
  type EmbeddingsAdapter,
  type VectorStoreAdapter,
  LangChainEmbeddingsAdapter,
  PineconeVectorStoreAdapter,
} from "./adapters";
import { extractDocument } from "./extract";
import { chunkDocument } from "./chunking";

export interface IndexingAdapters {
  embeddings?: EmbeddingsAdapter;
  vectorStore?: VectorStoreAdapter;
}

/**
 * Indexes a document into the Pinecone vector store using the default namespace.
 */
export async function indexDocument(
  documentId: string,
  adapters?: IndexingAdapters
): Promise<{ success: boolean; chunksCount: number }> {
  const embeddings = adapters?.embeddings ?? new LangChainEmbeddingsAdapter();
  const vectorStore = adapters?.vectorStore ?? new PineconeVectorStoreAdapter();

  // 1. Load document and current version
  const doc = await prisma.document.findUnique({
    where: { id: documentId },
    include: {
      versions: true,
    },
  });

  if (!doc || !doc.isActive || !doc.currentVersionId) {
    throw new Error(`Document ${documentId} is not eligible for indexing`);
  }

  const currentVersion = doc.versions.find((v) => v.id === doc.currentVersionId);
  if (!currentVersion) {
    throw new Error(`Current version ${doc.currentVersionId} not found for document ${documentId}`);
  }

  // 2. Mark PENDING
  await prisma.document.update({
    where: { id: doc.id },
    data: {
      indexingStatus: DocumentIndexingStatus.PENDING,
    },
  });

  try {
    // 3. Fetch file from storage
    const buffer = await getObject(currentVersion.storageKey);

    // 4. Extract text
    const extracted = await extractDocument({
      name: currentVersion.fileName,
      type: currentVersion.mimeType,
      size: currentVersion.sizeBytes,
      buffer,
    });

    // 5. Chunk text
    const chunks = await chunkDocument({
      documentId: doc.id,
      versionId: currentVersion.id,
      title: doc.title,
      category: doc.category,
      extracted,
    });

    if (chunks.length > 0) {
      // 6. Embed in batches
      const batchSize = 20;
      const vectorsToUpsert = [];

      for (let i = 0; i < chunks.length; i += batchSize) {
        const batchChunks = chunks.slice(i, i + batchSize);
        const texts = batchChunks.map((c) => c.content);
        const embeddingsList = await embeddings.embedDocuments(texts);

        for (let j = 0; j < batchChunks.length; j++) {
          vectorsToUpsert.push({
            id: batchChunks[j].id,
            values: embeddingsList[j],
            metadata: batchChunks[j].metadata,
          });
        }
      }

      // 7. Upsert vectors
      await vectorStore.upsertVectors(vectorsToUpsert);
    }

    // 8. Stale vector cleanup for previous version if this was a replacement
    if (doc.indexedVersionId && doc.indexedVersionId !== currentVersion.id) {
      try {
        await vectorStore.deleteByFilter({
          documentId: doc.id,
          versionId: doc.indexedVersionId,
        });
      } catch (cleanupErr) {
        console.error(`Warning: Failed to clean up stale vectors for version ${doc.indexedVersionId}:`, cleanupErr);
      }
    }

    // 9. Mark INDEXED only if this version is still the document's current version.
    // If a newer version was uploaded while this run was in flight, discard this
    // run's vectors so search results never mix superseded content.
    const latest = await prisma.document.findUnique({
      where: { id: doc.id },
      select: { currentVersionId: true },
    });

    if (latest?.currentVersionId !== currentVersion.id) {
      try {
        await vectorStore.deleteByFilter({
          documentId: doc.id,
          versionId: currentVersion.id,
        });
      } catch (cleanupErr) {
        console.error(`Warning: Failed to discard superseded vectors for version ${currentVersion.id}:`, cleanupErr);
      }
      return { success: true, chunksCount: 0 };
    }

    await prisma.document.update({
      where: { id: doc.id },
      data: {
        indexingStatus: DocumentIndexingStatus.INDEXED,
        indexedVersionId: currentVersion.id,
        indexedAt: new Date(),
      },
    });

    return { success: true, chunksCount: chunks.length };
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : "Unknown indexing error";
    console.error(`[AI Indexing Error] Failed to index document ${documentId}:`, errorMsg);

    try {
      await prisma.document.update({
        where: { id: doc.id },
        data: {
          indexingStatus: DocumentIndexingStatus.FAILED,
        },
      });
    } catch (statusErr) {
      console.error(`[AI Indexing Error] Failed to persist FAILED status for document ${documentId}:`, statusErr);
    }

    throw err;
  }
}

/**
 * Deindexes a document from the vector store by metadata filter.
 */
export async function deindexDocument(
  documentId: string,
  versionId?: string,
  adapters?: IndexingAdapters
): Promise<void> {
  const vectorStore = adapters?.vectorStore ?? new PineconeVectorStoreAdapter();

  const filter: Record<string, unknown> = { documentId };
  if (versionId) {
    filter.versionId = versionId;
  }

  await vectorStore.deleteByFilter(filter);

  // If entire document is deindexed, reset document record indexing status
  if (!versionId) {
    try {
      if (typeof (prisma.document as any)?.updateMany === "function") {
        await prisma.document.updateMany({
          where: { id: documentId },
          data: {
            indexingStatus: DocumentIndexingStatus.NOT_INDEXED,
            indexedVersionId: null,
            indexedAt: null,
          },
        });
      } else if (typeof (prisma.document as any)?.update === "function") {
        await prisma.document.update({
          where: { id: documentId },
          data: {
            indexingStatus: DocumentIndexingStatus.NOT_INDEXED,
            indexedVersionId: null,
            indexedAt: null,
          },
        });
      }
    } catch {
      // Don't fail deindex if document record is already removed or mocked
    }
  }
}

/**
 * Admin-only retry entry point for failed document indexing.
 */
export async function retryIndexing(
  actor: { id: string; role: Role },
  documentId: string,
  adapters?: IndexingAdapters
): Promise<{ success: boolean; chunksCount: number }> {
  if (actor.role !== Role.SYSTEM_ADMIN) {
    throw new Error("Forbidden: Only system administrators can retry document indexing");
  }

  return indexDocument(documentId, adapters);
}
