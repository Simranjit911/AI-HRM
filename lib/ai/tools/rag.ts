import "server-only";
import { z } from "zod";
import { Role } from "@prisma/client";
import { retrieveAuthorizedChunks } from "@/lib/ai/rag-service";
import { searchCompanyDocumentsInputSchema } from "@/lib/validations/chat";

export interface ToolActor {
  id: string;
  role: Role;
  name?: string;
  email?: string;
}

export const searchCompanyDocumentsTool = {
  name: "searchCompanyDocuments",
  description: "Search active, authorized company documents, policies, and handbooks using semantic vector search. Returns verified excerpts and source metadata for citations.",
  schema: searchCompanyDocumentsInputSchema,
  requiresConfirmation: false,
  async execute(actor: ToolActor, input: z.infer<typeof searchCompanyDocumentsInputSchema>) {
    const chunks = await retrieveAuthorizedChunks(actor, input.query, input.k || 5);
    return {
      query: input.query,
      resultsCount: chunks.length,
      chunks: chunks.map((c) => ({
        documentId: c.documentId,
        title: c.title,
        category: c.category,
        page: c.page,
        citation: c.page ? `[${c.title}, p.${c.page}]` : `[${c.title}]`,
        content: c.content,
        score: Number(c.score.toFixed(4)),
      })),
    };
  },
};
