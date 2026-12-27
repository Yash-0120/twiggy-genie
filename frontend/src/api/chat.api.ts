import { apiClient } from "./client";

import { appConfig } from "../config/app.config";

import type { GenieFoodResults } from "../types/food-result.types";

import type {
  ChatRequest,
  ChatStreamCallbacks,
  ChatCompleteEvent,
  ChatErrorEvent,
  ToolTrace,
  OrderPreview,
} from "../types/chat.types";

// ==========================================
// STREAM CHAT OPTIONS
// ==========================================

interface StreamChatOptions {
  request: ChatRequest;
  token: string;
  callbacks: ChatStreamCallbacks;
  signal?: AbortSignal;
}

// ==========================================
// PARSE SSE EVENT
// ==========================================

function parseSseEvent(block: string) {
  let event = "message";

  const dataLines: string[] = [];

  for (const line of block.split(/\r\n|\r|\n/)) {
    if (!line || line.startsWith(":")) {
      continue;
    }

    const separator = line.indexOf(":");

    const field = separator === -1 ? line : line.slice(0, separator);

    let value = separator === -1 ? "" : line.slice(separator + 1);

    if (value.startsWith(" ")) {
      value = value.slice(1);
    }

    if (field === "event") {
      event = value;
    }

    if (field === "data") {
      dataLines.push(value);
    }
  }

  if (dataLines.length === 0) {
    return null;
  }

  return {
    event,
    data: dataLines.join("\n"),
  };
}

// ==========================================
// STREAM GENIE CHAT
// ==========================================

async function streamChat({
  request,
  token,
  callbacks,
  signal,
}: StreamChatOptions): Promise<void> {
  const controller = new AbortController();

  const abortRequest = () => {
    controller.abort(signal?.reason);
  };

  signal?.addEventListener("abort", abortRequest, { once: true });

  if (signal?.aborted) {
    abortRequest();
  }

  const timeout = setTimeout(() => {
    controller.abort(
      new DOMException("The AI request timed out.", "TimeoutError"),
    );
  }, appConfig.chatTimeout);

  let reader: ReadableStreamDefaultReader<Uint8Array> | undefined;

  let completed = false;

  let failed = false;

  // ==========================================
  // HANDLE STREAMING EVENTS
  // ==========================================

  function handleEvent(block: string) {
    const parsed = parseSseEvent(block);

    if (!parsed || completed || failed) {
      return;
    }

    const payload = JSON.parse(parsed.data);

    switch (parsed.event) {
      // Conversation initialization.

      case "conversation":
        callbacks.onConversation(payload.conversationId);

        break;

      // Streaming assistant response.

      case "text-delta":
        callbacks.onTextDelta(payload.text);

        break;

      // Live MCP tool activity.

      case "tool-trace":
        callbacks.onToolTrace(payload.trace as ToolTrace);

        break;

      // ==========================================
      // STRUCTURED FOOD RESULTS
      // ==========================================

      case "food-results": {
        const event = payload as {
          results?: GenieFoodResults;
        } | null;

        if (
          event?.results &&
          (event.results.source === "search_restaurants" ||
            event.results.source === "get_menu") &&
          Array.isArray(event.results.restaurants) &&
          Array.isArray(event.results.dishes)
        ) {
          callbacks.onFoodResults?.(event.results);
        }

        break;
      }

      // Secure order preview.

      case "order-preview":
        callbacks.onOrderPreview(payload.preview as OrderPreview);

        break;

      // Invalidate outdated order preview.

      case "preview-invalidated":
        callbacks.onPreviewInvalidated();

        break;

      // Completed assistant response.

      case "complete":
        callbacks.onComplete(payload as ChatCompleteEvent);

        completed = true;

        break;

      // Streaming error.

      case "error":
        callbacks.onError(payload as ChatErrorEvent);

        failed = true;

        break;

      default:
        break;
    }
  }

  try {
    // ==========================================
    // AUTHENTICATED STREAM REQUEST
    // ==========================================

    const response = await fetch(`${appConfig.apiBaseUrl}/chat/stream`, {
      method: "POST",

      headers: {
        "Content-Type": "application/json",

        Accept: "text/event-stream",

        Authorization: `Bearer ${token}`,
      },

      body: JSON.stringify(request),

      signal: controller.signal,

      cache: "no-store",
    });

    if (!response.ok) {
      const errorBody = await response.json().catch(() => null);

      throw new Error(
        errorBody?.message || `Chat request failed (${response.status}).`,
      );
    }

    if (!response.headers.get("content-type")?.includes("text/event-stream")) {
      throw new Error("Unexpected response from the chat server.");
    }

    if (!response.body) {
      throw new Error("The chat server returned no response stream.");
    }

    reader = response.body.getReader();

    const decoder = new TextDecoder();

    let buffer = "";

    // ==========================================
    // PROCESS STREAM CHUNKS
    // ==========================================

    while (!completed && !failed) {
      const { value, done } = await reader.read();

      if (done) {
        buffer += decoder.decode();

        break;
      }

      buffer += decoder.decode(value, {
        stream: true,
      });

      let boundary = buffer.match(/\r?\n\r?\n/);

      while (boundary && boundary.index !== undefined) {
        const block = buffer.slice(0, boundary.index);

        buffer = buffer.slice(boundary.index + boundary[0].length);

        handleEvent(block);

        if (completed || failed) {
          break;
        }

        boundary = buffer.match(/\r?\n\r?\n/);
      }

      // Prevent excessive stream buffer growth.

      if (buffer.length > 1_000_000) {
        throw new Error("The chat response exceeded the stream buffer limit.");
      }
    }

    if (!completed && !failed) {
      throw new Error(
        "The AI response ended unexpectedly. " +
          "Check your cart before retrying.",
      );
    }
  } catch (error) {
    if (signal?.aborted) {
      throw error;
    }

    if (!completed && !failed) {
      callbacks.onError({
        message:
          error instanceof Error
            ? error.message
            : "Unable to communicate with Genie.",

        retryable: false,
      });
    }
  } finally {
    // ==========================================
    // CLEAN UP STREAM RESOURCES
    // ==========================================

    clearTimeout(timeout);

    signal?.removeEventListener("abort", abortRequest);

    if (reader) {
      try {
        await reader.cancel();
      } catch {
        // Stream may already be closed.
      }

      reader.releaseLock();
    }
  }
}

// ==========================================
// DELETE CONVERSATION
// ==========================================

async function deleteConversation(conversationId: string): Promise<void> {
  await apiClient.delete(`/chat/${encodeURIComponent(conversationId)}`);
}

// ==========================================
// EXPORT CHAT API
// ==========================================

export const chatApi = {
  streamChat,
  deleteConversation,
};
