import "server-only";
import { DocumentIndexingStatus, Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { canAccessDocument } from "@/lib/services/document-service";
import {
  type EmbeddingsAdapter,
  type VectorStoreAdapter,
  LangChainEmbeddingsAdapter,
  PineconeVectorStoreAdapter,
} from "./adapters";

export interface AuthorizedChunk {
  content: string;
  documentId: string;
  versionId: string;
  title: string;
  category: string;
  page: number | null;
  chunkIndex: number;
  score: number;
}

export interface RagAdapters {
  embeddings?: EmbeddingsAdapter;
  vectorStore?: VectorStoreAdapter;
}

/**
 * Retrieves document chunks authorized for the current actor using permission-aware RAG.
 * Enforces pre-filtering and post-filtering against the database authorization source of truth.
 */
export async function retrieveAuthorizedChunks(
  actor: { id: string; role: Role },
  question: string,
  k: number = 5,
  adapters?: RagAdapters
): Promise<AuthorizedChunk[]> {
  const embeddings = adapters?.embeddings ?? new LangChainEmbeddingsAdapter();
  const vectorStore = adapters?.vectorStore ?? new PineconeVectorStoreAdapter();

  // 1 & 2 & 3 & 4. Query database for active, indexed documents and verify access
  const activeIndexedDocs = await prisma.document.findMany({
    where: {
      isActive: true,
      indexingStatus: DocumentIndexingStatus.INDEXED,
      currentVersionId: { not: null },
    },
    select: {
      id: true,
      ownerUserId: true,
      visibility: true,
      isActive: true,
      currentVersionId: true,
      indexedVersionId: true,
    },
  });

  const allowedDocIds: string[] = [];
  const allowedVersionIds: string[] = [];
  const allowedDocVersionMap = new Map<string, string>();

  for (const doc of activeIndexedDocs) {
    // Only eligible if the indexed version is the current active version
    if (!doc.currentVersionId || doc.indexedVersionId !== doc.currentVersionId) {
      continue;
    }

    const hasAccess = await canAccessDocument(actor, doc);
    if (hasAccess) {
      allowedDocIds.push(doc.id);
      allowedVersionIds.push(doc.currentVersionId);
      allowedDocVersionMap.set(doc.id, doc.currentVersionId);
    }
  }

  // An empty authorized set must return immediately without attempting an unfiltered retrieval
  if (allowedDocIds.length === 0) {
    return [];
  }

  // 5. Embed query
  const queryVector = await embeddings.embedQuery(question);

  // 6. Pinecone metadata filter
  const filter = {
    documentId: { $in: allowedDocIds },
    versionId: { $in: allowedVersionIds },
  };

  const matches = await vectorStore.queryVectors(queryVector, k * 2, filter);

  // 7. Post-filter every returned vector against database-derived authorized set
  const authorizedChunks: AuthorizedChunk[] = [];

  for (const match of matches) {
    const meta = match.metadata;
    if (!meta || !meta.documentId || !meta.versionId) {
      continue;
    }

    // Verify documentId and versionId match current DB truth
    const expectedVersionId = allowedDocVersionMap.get(meta.documentId);
    if (!expectedVersionId || expectedVersionId !== meta.versionId) {
      continue;
    }

    authorizedChunks.push({
      content: meta.content || "",
      documentId: meta.documentId,
      versionId: meta.versionId,
      title: meta.title || "Untitled Document",
      category: meta.category || "General",
      page: meta.page ?? null,
      chunkIndex: meta.chunkIndex ?? 0,
      score: match.score,
    });

    if (authorizedChunks.length >= k) {
      break;
    }
  }

  return authorizedChunks;
}
