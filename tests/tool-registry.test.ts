import { describe, expect, it } from "vitest";
import { ALL_TOOLS, getToolByName, validateToolRegistry } from "@/lib/ai/tool-registry";

describe("AI tool registry", () => {
  it("contains only structurally valid tools", () => expect(validateToolRegistry()).toEqual([]));

  it("rejects unknown lookups", () => {
    const first = Object.values(ALL_TOOLS)[0];
    expect(getToolByName(first.name)).toBe(first);
    expect(getToolByName(`${first.name}-unknown`)).toBeUndefined();
  });

  it("requires preflight for confirmation tools", () => {
    for (const tool of Object.values(ALL_TOOLS)) if (tool.requiresConfirmation) expect(tool.preflight).toEqual(expect.any(Function));
  });
});
