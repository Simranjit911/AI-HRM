import "server-only";
import { RecursiveCharacterTextSplitter } from "@langchain/textsplitters";
import type { ExtractedDocument } from "./extract";
import type { VectorMetadata } from "./adapters";

export interface DocumentChunk {
  id: string;
  content: string;
  metadata: VectorMetadata;
}

export interface ChunkDocumentParams {
  documentId: string;
  versionId: string;
  title: string;
  category: string;
  extracted: ExtractedDocument;
  chunkSize?: number;
  chunkOverlap?: number;
}

/**
 * Splits extracted document text into chunks preserving page metadata and chunk order.
 */
export async function chunkDocument(params: ChunkDocumentParams): Promise<DocumentChunk[]> {
  const splitter = new RecursiveCharacterTextSplitter({
    chunkSize: params.chunkSize ?? 1000,
    chunkOverlap: params.chunkOverlap ?? 200,
  });

  const chunks: DocumentChunk[] = [];
  let chunkIndex = 0;

  if (params.extracted.pages && params.extracted.pages.length > 0) {
    for (const pageItem of params.extracted.pages) {
      if (!pageItem.text || !pageItem.text.trim()) continue;

      const pageTexts = await splitter.splitText(pageItem.text);
      for (const text of pageTexts) {
        if (!text.trim()) continue;

        const id = `${params.documentId}_${params.versionId}_${chunkIndex}`;
        chunks.push({
          id,
          content: text.trim(),
          metadata: {
            documentId: params.documentId,
            versionId: params.versionId,
            page: pageItem.page,
            chunkIndex,
            title: params.title,
            category: params.category,
            content: text.trim(),
          },
        });
        chunkIndex++;
      }
    }
  } else if (params.extracted.text && params.extracted.text.trim()) {
    const rawTexts = await splitter.splitText(params.extracted.text);
    for (const text of rawTexts) {
      if (!text.trim()) continue;

      const id = `${params.documentId}_${params.versionId}_${chunkIndex}`;
      chunks.push({
        id,
        content: text.trim(),
        metadata: {
          documentId: params.documentId,
          versionId: params.versionId,
          page: null,
          chunkIndex,
          title: params.title,
          category: params.category,
          content: text.trim(),
        },
      });
      chunkIndex++;
    }
  }

  return chunks;
}
