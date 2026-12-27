import { randomUUID } from "node:crypto";

import type { ModelMessage } from "ai";

const MAX_MESSAGES = 40;

const MAX_CONTEXT_MESSAGES = 16;

const MAX_CONTEXT_CHARACTERS = 16000;

const MAX_CONVERSATIONS = 1000;

const MAX_CONVERSATIONS_PER_USER = 10;

const CONVERSATION_TTL_MS = 60 * 60 * 1000;

interface Conversation {
  id: string;

  userId: number;

  messages: ModelMessage[];

  createdAt: number;

  updatedAt: number;

  busy: boolean;
}

class ConversationService {
  private readonly conversations = new Map<string, Conversation>();

  private readonly activeUsers = new Map<number, string>();

  private cleanupExpired(): void {
    const now = Date.now();

    for (const [id, conversation] of this.conversations) {
      if (
        !conversation.busy &&
        now - conversation.updatedAt > CONVERSATION_TTL_MS
      ) {
        this.conversations.delete(id);
      }
    }
  }

  private optimizeHistory(messages: ModelMessage[]): ModelMessage[] {
    const recent = messages.slice(-MAX_CONTEXT_MESSAGES);

    const selected: ModelMessage[] = [];

    let characters = 0;

    // Preserve complete user-assistant message pairs.

    for (let i = recent.length - 2; i >= 0; i -= 2) {
      const userMessage = recent[i];

      const assistantMessage = recent[i + 1];

      const pairSize =
        JSON.stringify(userMessage).length +
        JSON.stringify(assistantMessage).length;

      if (characters + pairSize > MAX_CONTEXT_CHARACTERS) {
        break;
      }

      selected.unshift(userMessage, assistantMessage);

      characters += pairSize;
    }

    return structuredClone(selected);
  }

  create(userId: number): string {
    this.cleanupExpired();

    if (this.activeUsers.has(userId)) {
      throw new Error("Conversation is already processing a message");
    }

    const userConversations = [...this.conversations.values()].filter(
      (conversation) => conversation.userId === userId,
    );

    if (userConversations.length >= MAX_CONVERSATIONS_PER_USER) {
      throw new Error("Conversation limit reached");
    }

    if (this.conversations.size >= MAX_CONVERSATIONS) {
      throw new Error("Conversation capacity reached");
    }

    const id = randomUUID();

    const now = Date.now();

    this.conversations.set(id, {
      id,

      userId,

      messages: [],

      createdAt: now,

      updatedAt: now,

      busy: false,
    });

    return id;
  }

  private getOwned(
    conversationId: string,

    userId: number,
  ): Conversation {
    this.cleanupExpired();

    const conversation = this.conversations.get(conversationId);

    if (!conversation || conversation.userId !== userId) {
      throw new Error("Conversation not found");
    }

    return conversation;
  }

  beginTurn(
    conversationId: string,

    userId: number,
  ): ModelMessage[] {
    const conversation = this.getOwned(conversationId, userId);

    if (conversation.busy || this.activeUsers.has(userId)) {
      throw new Error("Conversation is already processing a message");
    }

    const history = this.optimizeHistory(conversation.messages);

    conversation.busy = true;

    conversation.updatedAt = Date.now();

    this.activeUsers.set(userId, conversationId);

    return history;
  }

  completeTurn(
    conversationId: string,

    userId: number,

    userMessage: string,

    assistantMessage: string,
  ): void {
    const conversation = this.getOwned(conversationId, userId);

    if (!conversation.busy || this.activeUsers.get(userId) !== conversationId) {
      throw new Error("No active conversation turn");
    }

    conversation.messages.push(
      {
        role: "user",
        content: userMessage,
      },

      {
        role: "assistant",
        content: assistantMessage,
      },
    );

    conversation.messages = conversation.messages.slice(-MAX_MESSAGES);

    conversation.updatedAt = Date.now();
  }

  endTurn(
    conversationId: string,

    userId: number,
  ): void {
    const conversation = this.conversations.get(conversationId);

    if (conversation && conversation.userId === userId) {
      conversation.busy = false;

      conversation.updatedAt = Date.now();
    }

    if (this.activeUsers.get(userId) === conversationId) {
      this.activeUsers.delete(userId);
    }
  }

  delete(
    conversationId: string,

    userId: number,
  ): void {
    const conversation = this.getOwned(conversationId, userId);

    if (conversation.busy) {
      throw new Error("Conversation is currently processing");
    }

    this.conversations.delete(conversationId);
  }
}

export const conversationService = new ConversationService();
