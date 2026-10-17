import "server-only";
import { Pinecone } from "@pinecone-database/pinecone";
import { env } from "@/lib/env";
import { getEmbeddingsProvider } from "./provider";

export interface VectorMetadata {
  documentId: string;
  versionId: string;
  page: number | null;
  chunkIndex: number;
  title: string;
  category: string;
  content: string;
  [key: string]: unknown;
}

export interface EmbeddingsAdapter {
  embedQuery(text: string): Promise<number[]>;
  embedDocuments(texts: string[]): Promise<number[][]>;
}

export interface VectorStoreAdapter {
  upsertVectors(
    vectors: Array<{
      id: string;
      values: number[];
      metadata: VectorMetadata;
    }>
  ): Promise<void>;

  queryVectors(
    queryVector: number[],
    topK: number,
    filter?: Record<string, unknown>
  ): Promise<
    Array<{
      id: string;
      score: number;
      metadata: VectorMetadata;
    }>
  >;

  deleteByFilter(filter: Record<string, unknown>): Promise<void>;
}

/**
 * Standard EmbeddingsAdapter using LangChain embeddings provider.
 */
export class LangChainEmbeddingsAdapter implements EmbeddingsAdapter {
  private provider = getEmbeddingsProvider();

  async embedQuery(text: string): Promise<number[]> {
    return this.provider.embedQuery(text);
  }

  async embedDocuments(texts: string[]): Promise<number[][]> {
    return this.provider.embedDocuments(texts);
  }
}

/**
 * Pinecone VectorStoreAdapter using default namespace.
 */
export class PineconeVectorStoreAdapter implements VectorStoreAdapter {
  private client: Pinecone;
  private indexName: string;

  constructor(apiKey?: string, indexName?: string) {
    const key = apiKey || env.PINECONE_API_KEY || process.env.PINECONE_API_KEY;
    if (!key) {
      throw new Error("Missing PINECONE_API_KEY in environment");
    }
    this.client = new Pinecone({ apiKey: key });
    this.indexName = indexName || env.PINECONE_INDEX_NAME || process.env.PINECONE_INDEX_NAME || "hr-app-docs";
  }

  private getIndex() {
    return this.client.index(this.indexName);
  }

  async upsertVectors(
    vectors: Array<{
      id: string;
      values: number[];
      metadata: VectorMetadata;
    }>
  ): Promise<void> {
    if (vectors.length === 0) return;
    const index = this.getIndex();
    // Batch upsert in chunks of 100 to stay within Pinecone payload limits
    const batchSize = 100;
    for (let i = 0; i < vectors.length; i += batchSize) {
      const batch = vectors.slice(i, i + batchSize).map((v) => ({
        id: v.id,
        values: v.values,
        metadata: v.metadata as Record<string, any>,
      }));
      await index.upsert({
        records: batch,
      });
    }
  }

  async queryVectors(
    queryVector: number[],
    topK: number,
    filter?: Record<string, unknown>
  ): Promise<
    Array<{
      id: string;
      score: number;
      metadata: VectorMetadata;
    }>
  > {
    const index = this.getIndex();
    const response = await index.query({
      vector: queryVector,
      topK,
      filter: filter as Record<string, any>,
      includeMetadata: true,
    });

    return (response.matches || []).map((match) => ({
      id: match.id,
      score: match.score ?? 0,
      metadata: (match.metadata as unknown as VectorMetadata) || {
        documentId: "",
        versionId: "",
        page: null,
        chunkIndex: 0,
        title: "",
        category: "",
        content: "",
      },
    }));
  }

  async deleteByFilter(filter: Record<string, unknown>): Promise<void> {
    const index = this.getIndex();
    await index.deleteMany({
      filter,
    });
  }
}

/**
 * In-memory Fake EmbeddingsAdapter for unit testing and offline development.
 */
export class FakeEmbeddingsAdapter implements EmbeddingsAdapter {
  private dimension: number;

  constructor(dimension: number = 8) {
    this.dimension = dimension;
  }

  async embedQuery(text: string): Promise<number[]> {
    return this.hashText(text);
  }

  async embedDocuments(texts: string[]): Promise<number[][]> {
    return texts.map((t) => this.hashText(t));
  }

  private hashText(text: string): number[] {
    const vec = new Array(this.dimension).fill(0);
    for (let i = 0; i < text.length; i++) {
      const charCode = text.charCodeAt(i);
      vec[i % this.dimension] = (vec[i % this.dimension] + charCode) % 100;
    }
    // Normalize to unit vector
    const norm = Math.sqrt(vec.reduce((sum, v) => sum + v * v, 0)) || 1;
    return vec.map((v) => v / norm);
  }
}

/**
 * In-memory Fake VectorStoreAdapter for testing.
 */
export class FakeVectorStoreAdapter implements VectorStoreAdapter {
  private store: Map<string, { id: string; values: number[]; metadata: VectorMetadata }> = new Map();

  async upsertVectors(
    vectors: Array<{
      id: string;
      values: number[];
      metadata: VectorMetadata;
    }>
  ): Promise<void> {
    for (const v of vectors) {
      this.store.set(v.id, v);
    }
  }

  async queryVectors(
    queryVector: number[],
    topK: number,
    filter?: Record<string, unknown>
  ): Promise<
    Array<{
      id: string;
      score: number;
      metadata: VectorMetadata;
    }>
  > {
    const results: Array<{ id: string; score: number; metadata: VectorMetadata }> = [];

    for (const item of this.store.values()) {
      if (filter && !this.matchesFilter(item.metadata, filter)) {
        continue;
      }
      // Calculate cosine similarity
      const score = this.cosineSimilarity(queryVector, item.values);
      results.push({ id: item.id, score, metadata: item.metadata });
    }

    results.sort((a, b) => b.score - a.score);
    return results.slice(0, topK);
  }

  async deleteByFilter(filter: Record<string, unknown>): Promise<void> {
    for (const [id, item] of Array.from(this.store.entries())) {
      if (this.matchesFilter(item.metadata, filter)) {
        this.store.delete(id);
      }
    }
  }

  private cosineSimilarity(a: number[], b: number[]): number {
    let dot = 0;
    let normA = 0;
    let normB = 0;
    for (let i = 0; i < Math.min(a.length, b.length); i++) {
      dot += a[i] * b[i];
      normA += a[i] * a[i];
      normB += b[i] * b[i];
    }
    const denom = Math.sqrt(normA) * Math.sqrt(normB);
    return denom === 0 ? 0 : dot / denom;
  }

  private matchesFilter(metadata: VectorMetadata, filter: Record<string, unknown>): boolean {
    for (const [key, value] of Object.entries(filter)) {
      if (value && typeof value === "object" && "$in" in (value as Record<string, unknown>)) {
        const inList = (value as { $in: unknown[] }).$in;
        if (!Array.isArray(inList) || !inList.includes(metadata[key])) {
          return false;
        }
      } else if (metadata[key] !== value) {
        return false;
      }
    }
    return true;
  }
}
