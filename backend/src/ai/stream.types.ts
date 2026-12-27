import type { GenieToolTrace } from "./genie.tools.js";

import type { GeniePreviewEvent } from "./preview-event.js";

export type GenieStreamEvent =
  | {
      type: "conversation";
      conversationId: string;
    }
  | {
      type: "text-delta";
      text: string;
    }
  | {
      type: "tool-trace";
      trace: GenieToolTrace;
    }
  | {
      type: "order-preview";
      preview: GeniePreviewEvent;
    }
  | {
      type: "preview-invalidated";
    }
  | {
      type: "complete";
      conversationId: string;
      response: string;
      model: string;
      fallbackUsed: boolean;

      metrics: {
        durationMs: number;
        toolCalls: number;
        steps: number;
        usage: unknown;
      };
    }
  | {
      type: "error";
      message: string;
      code?: string;
      retryable?: boolean;
    };

export type GenieStreamEmitter = (event: GenieStreamEvent) => void;
