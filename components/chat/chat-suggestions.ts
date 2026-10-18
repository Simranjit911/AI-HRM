type ChatRole = "SYSTEM_ADMIN" | "MANAGER" | "EMPLOYEE";

export interface SuggestionMessage {
  role: "USER" | "ASSISTANT" | "SYSTEM";
  content: string;
  confirmations?: unknown[];
}

export interface SuggestionContext {
  role?: string | null;
  messages: SuggestionMessage[];
}

type Topic = "attendance" | "leave" | "documents" | "people" | "profile";

const MAX_SUGGESTIONS = 3;
const CONTEXT_WINDOW = 6;

const TOPIC_KEYWORDS: Array<[Topic, string[]]> = [
  [
    "attendance",
    [
      "attendance",
      "check in",
      "check-in",
      "checkin",
      "check out",
      "check-out",
      "checkout",
      "late",
      "worked",
      "clock",
      "shift",
      "absent",
      "absence",
    ],
  ],
  [
    "leave",
    [
      "leave",
      "vacation",
      "pto",
      "time off",
      "time-off",
      "sick",
      "casual",
      "holiday",
      "balance",
      "approval",
      "approve",
      "reject",
    ],
  ],
  [
    "documents",
    [
      "policy",
      "policies",
      "document",
      "handbook",
      "guideline",
      "regulation",
      "indexed",
      "index",
    ],
  ],
  [
    "people",
    [
      "employee",
      "employees",
      "team",
      "report",
      "reports",
      "headcount",
      "department",
      "role",
      "promote",
      "demote",
      "staff",
      "organization",
      "org",
    ],
  ],
  ["profile", ["profile", "my details", "my info", "reporting line", "my manager"]],
];

const STATIC_SUGGESTIONS: Record<ChatRole, string[]> = {
  SYSTEM_ADMIN: [
    "Check today's leave approval queue",
    "Search active employees in Engineering",
    "What company policies are currently indexed?",
  ],
  MANAGER: [
    "Show today's team attendance",
    "Are there any pending leave requests for my team?",
    "What is our policy on compassionate leave?",
  ],
  EMPLOYEE: [
    "What is my remaining leave balance?",
    "Show my attendance record for this month",
    "How do I request an attendance correction?",
  ],
};

const TOPIC_SUGGESTIONS: Record<ChatRole, Partial<Record<Topic, string[]>>> = {
  EMPLOYEE: {
    attendance: [
      "Show my attendance record for this month",
      "Check me in",
      "Request an attendance correction",
    ],
    leave: [
      "What is my remaining leave balance?",
      "Show my recent leave requests",
      "How do I apply for sick leave?",
    ],
    documents: [
      "Which company policies are indexed?",
      "What does the leave policy say?",
      "Search documents for attendance rules",
    ],
    people: ["Who is my manager?", "Show my profile details"],
    profile: ["Show my profile details", "Who is my manager?"],
  },
  MANAGER: {
    attendance: [
      "Show today's team attendance",
      "Who on my team is checked in?",
      "Show team attendance for yesterday",
    ],
    leave: [
      "Are there any pending leave requests for my team?",
      "Show my team's upcoming leaves",
      "Show the team leave calendar for this month",
    ],
    documents: [
      "What is our policy on compassionate leave?",
      "Search documents for the leave policy",
    ],
    people: ["Show my direct reports", "How many people report to me?"],
    profile: ["Show my profile details"],
  },
  SYSTEM_ADMIN: {
    attendance: [
      "Show organization attendance for today",
      "Who is late today?",
      "Show organization attendance for yesterday",
    ],
    leave: [
      "Check today's leave approval queue",
      "Show recent organization leave requests",
      "Show the org leave calendar for this month",
    ],
    documents: [
      "What company policies are currently indexed?",
      "Search documents for the employee handbook",
    ],
    people: [
      "List active employees",
      "Search active employees in Engineering",
      "Show organization headcount",
    ],
    profile: ["Show my profile details"],
  },
};

function normalizeRole(role?: string | null): ChatRole {
  if (role === "SYSTEM_ADMIN" || role === "MANAGER") {
    return role;
  }
  return "EMPLOYEE";
}

function normalize(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, " ");
}

function detectTopics(messages: SuggestionMessage[]): Topic[] {
  const ordered: Topic[] = [];

  for (let i = messages.length - 1; i >= 0; i--) {
    const text = messages[i]?.content?.toLowerCase() ?? "";
    if (!text) continue;

    for (const [topic, keywords] of TOPIC_KEYWORDS) {
      if (!ordered.includes(topic) && keywords.some((keyword) => text.includes(keyword))) {
        ordered.push(topic);
      }
    }
  }

  return ordered;
}

export function getStaticSuggestions(role?: string | null): string[] {
  return [...STATIC_SUGGESTIONS[normalizeRole(role)]];
}

/**
 * Builds composer suggestions from the live conversation:
 * - Before the first user message: static per-role defaults.
 * - After interaction: topic-aware follow-ups derived from recent messages.
 * - While an action awaits confirmation: no suggestions (the confirmation card owns the flow).
 */
export function buildChatSuggestions(context: SuggestionContext): string[] {
  const { role, messages } = context;
  const normalizedRole = normalizeRole(role);
  const staticSuggestions = STATIC_SUGGESTIONS[normalizedRole];

  const lastAssistant = [...messages].reverse().find((m) => m.role === "ASSISTANT");
  if (lastAssistant && (lastAssistant.confirmations?.length ?? 0) > 0) {
    return [];
  }

  const userMessages = messages.filter((m) => m.role === "USER" && m.content.trim());
  if (userMessages.length === 0) {
    return [...staticSuggestions];
  }

  const used = new Set(userMessages.map((m) => normalize(m.content)));
  const windowMessages = messages.slice(-CONTEXT_WINDOW);
  const topics = detectTopics(windowMessages);

  const pool: string[] = [];
  for (const topic of topics) {
    pool.push(...(TOPIC_SUGGESTIONS[normalizedRole][topic] ?? []));
  }
  pool.push(...staticSuggestions);

  const seen = new Set<string>();
  const result: string[] = [];

  for (const suggestion of pool) {
    const key = normalize(suggestion);
    if (used.has(key) || seen.has(key)) continue;
    seen.add(key);
    result.push(suggestion);
    if (result.length >= MAX_SUGGESTIONS) break;
  }

  return result.length > 0 ? result : [...staticSuggestions];
}
