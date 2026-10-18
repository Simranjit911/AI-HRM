import { describe, it, expect } from "vitest";
import { toJsonSchema } from "@langchain/core/utils/json_schema";
import { ALL_TOOLS } from "@/lib/ai/tool-registry";

/**
 * LLM tool binding serializes every tool schema to JSON Schema.
 * Any Zod transform (e.g. z.preprocess / .transform) is not representable
 * and breaks binding for the entire role toolset ("Transforms cannot be
 * represented in JSON Schema"). This suite guards every tool schema.
 */
describe("AI tool schemas serialize to JSON Schema for LLM binding", () => {
  const tools = Object.values(ALL_TOOLS);

  it.each(tools.map((t) => [t.name, t] as const))(
    "%s converts to a JSON Schema object",
    (_name, def) => {
      expect(() => toJsonSchema(def.schema)).not.toThrow();

      const json = toJsonSchema(def.schema) as Record<string, unknown>;
      expect(json.type).toBe("object");
      expect(json.properties).toBeDefined();
    }
  );
});
