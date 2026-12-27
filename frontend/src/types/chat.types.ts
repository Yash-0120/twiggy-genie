export type ChatRole = "user" | "assistant";

import type { GenieFoodResults, ChatFoodResults } from "./food-result.types";

export type ChatMessageStatus =
  | "streaming"
  | "completed"
  | "failed"
  | "cancelled";

export type McpToolName =
  | "search_restaurants"
  | "get_menu"
  | "add_to_cart"
  | "view_cart"
  | "preview_order"
  | "place_order"
  | "track_order"
  | "cancel_order";

export interface ToolTrace {
  toolName: McpToolName;
  status: "started" | "completed" | "failed";
  durationMs?: number;
}

export interface OrderPreview {
  confirmationId: string;
  totalAmount: number;
  requiresExtraApproval: boolean;
  expiresAt: string;
  cartVersion: number;
}

export interface ChatMetrics {
  durationMs: number;
  toolCalls: number;
  steps: number;
  usage?: unknown;
}

export interface ChatMessage {
  id: string;
  role: ChatRole;
  content: string;
  status: ChatMessageStatus;
  createdAt: string;
  toolTraces: ToolTrace[];
  error?: string;
  metrics?: ChatMetrics;
  foodResults?: ChatFoodResults;
}

export interface ChatRequest {
  message: string;
  conversationId?: string;
}

export interface ChatCompleteEvent {
  conversationId: string;
  response: string;
  model: string;
  fallbackUsed: boolean;
  metrics: ChatMetrics;
}

export interface ChatErrorEvent {
  message: string;
  code?: string;
  retryable?: boolean;
}

export interface ChatStreamCallbacks {
  onConversation: (conversationId: string) => void;

  onTextDelta: (text: string) => void;

  onFoodResults?: (results: GenieFoodResults) => void;

  onToolTrace: (trace: ToolTrace) => void;

  onOrderPreview: (preview: OrderPreview) => void;

  onPreviewInvalidated: () => void;

  onComplete: (event: ChatCompleteEvent) => void;

  onError: (event: ChatErrorEvent) => void;
}
