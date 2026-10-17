import "server-only";
import { ChatOpenRouter } from "@langchain/openrouter";
import { OpenAIEmbeddings } from "@langchain/openai";
import { env } from "@/lib/env";

/**
 * Returns a configured ChatOpenRouter model instance using validated server-side environment.
 */
export function getChatModel(options: { temperature?: number } = {}) {
  const apiKey = env.OPEN_ROUTER_KEY || env.OPENROUTER_API_KEY || process.env.OPEN_ROUTER_KEY || process.env.OPENROUTER_API_KEY;
  if (!apiKey) {
    throw new Error("Missing OpenRouter API key. Please configure OPEN_ROUTER_KEY in your environment.");
  }

  const model = env.OPENROUTER_MODEL || process.env.OPENROUTER_MODEL || "openrouter/free" || "openai/gpt-4o-mini";

  return new ChatOpenRouter({
    apiKey,
    model,
    temperature: options.temperature ?? 0.2,
  });
}

/**
 * Returns a configured Embeddings instance.
 * Defaults to Jina embeddings (if JINA_API_KEY is present) or OpenAIEmbeddings with baseURL.
 */
export function getEmbeddingsProvider() {
  const jinaKey = env.JINA_API_KEY || process.env.JINA_API_KEY;
  if (jinaKey && jinaKey !== "replace_me") {
    return new OpenAIEmbeddings({
      apiKey: jinaKey,
      model: "jina-embeddings-v3",
      configuration: {
        baseURL: "https://api.jina.ai/v1",
      },
    });
  }

  const openRouterKey = env.OPEN_ROUTER_KEY || env.OPENROUTER_API_KEY || process.env.OPEN_ROUTER_KEY || process.env.OPENROUTER_API_KEY;
  if (openRouterKey && openRouterKey !== "replace_me") {
    return new OpenAIEmbeddings({
      apiKey: openRouterKey,
      model: "text-embedding-3-small",
      configuration: {
        baseURL: "https://openrouter.ai/api/v1",
      },
    });
  }

  // Fallback for tests / offline
  return new OpenAIEmbeddings({
    apiKey: "placeholder-key",
    model: "text-embedding-3-small",
  });
}
