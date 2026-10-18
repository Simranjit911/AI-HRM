import { describe, it, expect } from "vitest";
import {
  buildChatSuggestions,
  getStaticSuggestions,
  type SuggestionMessage,
} from "@/components/chat/chat-suggestions";

function user(content: string): SuggestionMessage {
  return { role: "USER", content };
}

function assistant(content: string, confirmations: unknown[] = []): SuggestionMessage {
  return { role: "ASSISTANT", content, confirmations };
}

describe("Chat composer dynamic suggestions", () => {
  it("returns static role defaults before the first user interaction", () => {
    expect(buildChatSuggestions({ role: "EMPLOYEE", messages: [] })).toEqual(
      getStaticSuggestions("EMPLOYEE")
    );
    expect(buildChatSuggestions({ role: "MANAGER", messages: [] })).toEqual(
      getStaticSuggestions("MANAGER")
    );
    expect(buildChatSuggestions({ role: "SYSTEM_ADMIN", messages: [] })).toEqual(
      getStaticSuggestions("SYSTEM_ADMIN")
    );
  });

  it("falls back to employee defaults for unknown or missing roles", () => {
    expect(buildChatSuggestions({ role: undefined, messages: [] })).toEqual(
      getStaticSuggestions("EMPLOYEE")
    );
    expect(buildChatSuggestions({ role: "CONTRACTOR", messages: [] })).toEqual(
      getStaticSuggestions("EMPLOYEE")
    );
  });

  it("generates leave-related follow-ups after a leave question", () => {
    const suggestions = buildChatSuggestions({
      role: "EMPLOYEE",
      messages: [
        user("I want to apply for vacation next week"),
        assistant("How many days would you like to take?"),
      ],
    });

    expect(suggestions.length).toBeGreaterThan(0);
    expect(suggestions.length).toBeLessThanOrEqual(3);
    expect(suggestions.some((s) => /leave/i.test(s))).toBe(true);
  });

  it("generates attendance-related follow-ups for an admin attendance question", () => {
    const suggestions = buildChatSuggestions({
      role: "SYSTEM_ADMIN",
      messages: [
        user("Who was late to work today?"),
        assistant("Here is the attendance overview."),
      ],
    });

    expect(suggestions).toContain("Show organization attendance for today");
  });

  it("prioritizes the topic of the most recent user message", () => {
    const suggestions = buildChatSuggestions({
      role: "MANAGER",
      messages: [
        user("Show me company policy documents"),
        assistant("Here are the indexed policies."),
        user("Who is on my team?"),
        assistant("Here is your direct reports list."),
      ],
    });

    expect(suggestions).toContain("Show my direct reports");
  });

  it("excludes suggestions the user already sent", () => {
    const used = "Show my attendance record for this month";
    const suggestions = buildChatSuggestions({
      role: "EMPLOYEE",
      messages: [user(used), assistant("Here is your attendance.")],
    });

    expect(suggestions).not.toContain(used);
  });

  it("returns no suggestions while a confirmation is pending", () => {
    const suggestions = buildChatSuggestions({
      role: "EMPLOYEE",
      messages: [
        user("Apply for casual leave tomorrow"),
        assistant("Please confirm this leave request.", [{ executionId: "exec-1" }]),
      ],
    });

    expect(suggestions).toEqual([]);
  });

  it("caps results at three unique suggestions", () => {
    const suggestions = buildChatSuggestions({
      role: "SYSTEM_ADMIN",
      messages: [
        user("Show me everything about employees, attendance, leave and policies"),
        assistant("Sure."),
      ],
    });

    expect(suggestions.length).toBeLessThanOrEqual(3);
    expect(new Set(suggestions).size).toBe(suggestions.length);
  });
});
