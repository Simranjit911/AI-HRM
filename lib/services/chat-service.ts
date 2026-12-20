import "server-only";
import { ChatRole, Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export interface CitationSource {
  documentId: string;
  title: string;
  page: number | null;
}

/**
 * Lists conversations owned by the authenticated user.
 */
export async function listConversations(userId: string) {
  return prisma.conversation.findMany({
    where: { userId },
    orderBy: { updatedAt: "desc" },
    select: {
      id: true,
      title: true,
      createdAt: true,
      updatedAt: true,
      _count: {
        select: { messages: true },
      },
    },
  });
}

/**
 * Retrieves a single conversation and its messages after verifying ownership.
 */
export async function getConversation(userId: string, conversationId: string) {
  const conversation = await prisma.conversation.findUnique({
    where: { id: conversationId },
    select: {
      id: true,
      userId: true,
      title: true,
      createdAt: true,
      updatedAt: true,
      messages: {
        orderBy: { createdAt: "asc" },
        select: {
          id: true,
          role: true,
          content: true,
          sources: true,
          createdAt: true,
        },
      },
      executions: {
        orderBy: { createdAt: "asc" },
        select: {
          id: true,
          messageId: true,
          toolName: true,
          input: true,
          output: true,
          status: true,
        },
      },
    },
  });

  if (!conversation) {
    throw new Error("Conversation not found");
  }

  if (conversation.userId !== userId) {
    throw new Error("Forbidden: You do not have permission to access this conversation");
  }

  return conversation;
}

/**
 * Creates a new conversation for the user.
 */
export async function createConversation(userId: string, title?: string) {
  return prisma.conversation.create({
    data: {
      userId,
      title: title ? title.trim().slice(0, 60) : "New Conversation",
    },
  });
}

/**
 * Deletes an owned conversation.
 */
export async function deleteConversation(userId: string, conversationId: string) {
  const conversation = await prisma.conversation.findUnique({
    where: { id: conversationId },
  });

  if (!conversation) {
    throw new Error("Conversation not found");
  }

  if (conversation.userId !== userId) {
    throw new Error("Forbidden: You do not have permission to delete this conversation");
  }

  return prisma.conversation.delete({
    where: { id: conversationId },
  });
}

/**
 * Saves a user message and automatically generates/updates conversation title if default.
 */
export async function saveUserMessage(
  conversationId: string,
  userId: string,
  content: string
) {
  const conversation = await prisma.conversation.findUnique({
    where: { id: conversationId },
  });

  if (!conversation) {
    throw new Error("Conversation not found");
  }

  if (conversation.userId !== userId) {
    throw new Error("Forbidden: You do not own this conversation");
  }

  const message = await prisma.chatMessage.create({
    data: {
      conversationId,
      role: ChatRole.USER,
      content: content.trim(),
    },
  });

  // Update title if it is "New Conversation" or null
  const shouldUpdateTitle = !conversation.title || conversation.title === "New Conversation";
  const newTitle = shouldUpdateTitle ? content.trim().slice(0, 60) : undefined;

  await prisma.conversation.update({
    where: { id: conversationId },
    data: {
      updatedAt: new Date(),
      ...(newTitle ? { title: newTitle } : {}),
    },
  });

  return message;
}

/**
 * Creates an initial durable assistant message for an in-flight turn.
 */
export async function createAssistantMessage(
  conversationId: string,
  initialContent: string = ""
) {
  return prisma.chatMessage.create({
    data: {
      conversationId,
      role: ChatRole.ASSISTANT,
      content: initialContent,
    },
  });
}

/**
 * Updates an assistant message as tokens finish streaming or on termination.
 */
export async function updateAssistantMessage(
  messageId: string,
  content: string,
  sources?: CitationSource[]
) {
  const message = await prisma.chatMessage.update({
    where: { id: messageId },
    data: {
      content,
      sources: sources && sources.length > 0 ? (sources as any) : Prisma.JsonNull,
    },
  });

  await prisma.conversation.update({
    where: { id: message.conversationId },
    data: { updatedAt: new Date() },
  });

  return message;
}

/**
 * Saves final assistant message along with citation source metadata (legacy/fallback helper).
 */
export async function saveAssistantMessage(
  conversationId: string,
  content: string,
  sources?: CitationSource[]
) {
  const message = await prisma.chatMessage.create({
    data: {
      conversationId,
      role: ChatRole.ASSISTANT,
      content,
      sources: sources && sources.length > 0 ? (sources as any) : Prisma.JsonNull,
    },
  });

  await prisma.conversation.update({
    where: { id: conversationId },
    data: { updatedAt: new Date() },
  });

  return message;
}

/**
 * Loads recent messages for agent model context (defaults to last 10 messages).
 */
export async function getRecentMessagesForContext(conversationId: string, limit: number = 10) {
  const messages = await prisma.chatMessage.findMany({
    where: { conversationId },
    orderBy: { createdAt: "desc" },
    take: limit,
  });

  // Reverse to chronological order
  return messages.reverse();
}

/**
 * Loads the most recent user message in a conversation. Used by retry flows so the
 * original user turn is not duplicated.
 */
export async function getLastUserMessage(conversationId: string) {
  return prisma.chatMessage.findFirst({
    where: { conversationId, role: ChatRole.USER },
    orderBy: { createdAt: "desc" },
  });
}

/**
 * Updates a conversation's title capped at 60 characters.
 */
export async function updateConversationTitle(
  userId: string,
  conversationId: string,
  title: string
) {
  const conversation = await prisma.conversation.findUnique({
    where: { id: conversationId },
  });

  if (!conversation || conversation.userId !== userId) {
    throw new Error("Forbidden: Cannot update this conversation");
  }

  return prisma.conversation.update({
    where: { id: conversationId },
    data: {
      title: title.trim().slice(0, 60),
    },
  });
}
