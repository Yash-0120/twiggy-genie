import { tool, jsonSchema, type ToolSet } from "ai";

import {
  extractFoodResults,
  type GenieFoodResultsEvent,
} from "./food-result-event.js";

import {
  GenieMcpClient,
  GENIE_TOOL_NAMES,
  type GenieToolName,
} from "./mcp.client.js";

import {
  extractPreviewEvent,
  type GeniePreviewEvent,
} from "./preview-event.js";

import { ToolExecutionGuard, ToolGuardError } from "./safety/tool-guard.js";

import {
  requiresTrustedApproval,
  isStateChangingTool,
} from "./safety/safety-policy.js";

import { sanitizeMcpContent } from "./safety/untrusted-data.js";

import { SequentialExecutionQueue } from "./safety/execution-queue.js";

// ==========================================
// TOOL TRACE TYPES
// ==========================================

export interface GenieToolTrace {
  toolName: GenieToolName;

  status: "started" | "completed" | "failed";

  durationMs?: number;
}

// ==========================================
// TOOL EXECUTION OPTIONS
// ==========================================

export interface GenieToolOptions {
  onTrace?: (trace: GenieToolTrace) => void;

  onPreview?: (preview: GeniePreviewEvent) => void;

  onFoodResults?: (results: GenieFoodResultsEvent) => void;

  onPreviewInvalidated?: () => void;

  guard?: ToolExecutionGuard;

  abortSignal?: AbortSignal;
}

// ==========================================
// CREATE GENIE MCP TOOLS
// ==========================================

export async function createGenieTools(
  client: GenieMcpClient,

  options: GenieToolOptions = {},
): Promise<ToolSet> {
  const tools: ToolSet = {};

  const guard = options.guard ?? new ToolExecutionGuard();

  const queue = new SequentialExecutionQueue();

  const discoveredTools = await client.listTools();

  for (const mcpTool of discoveredTools) {
    const toolName = mcpTool.name as GenieToolName;

    if (!GENIE_TOOL_NAMES.includes(toolName)) {
      continue;
    }

    // Placement and cancellation are reserved
    // for trusted application actions.

    if (requiresTrustedApproval(toolName) || toolName === "cancel_order") {
      continue;
    }

    tools[toolName] = tool({
      description: mcpTool.description ?? toolName,

      inputSchema: jsonSchema<Record<string, unknown>>(mcpTool.inputSchema),

      execute: async (args, executionOptions) => {
        return queue.run(async () => {
          const startTime = Date.now();

          let dispatched = false;

          // Notify frontend that tool execution started.

          options.onTrace?.({
            toolName,

            status: "started",
          });

          try {
            // Check cancellation signals.

            options.abortSignal?.throwIfAborted();

            executionOptions.abortSignal?.throwIfAborted();

            // Validate tool execution using safety guard.

            const validatedArgs = guard.authorize(toolName, args);

            // Invalidate previous order preview when
            // cart changes or a new preview is requested.

            if (toolName === "add_to_cart" || toolName === "preview_order") {
              options.onPreviewInvalidated?.();
            }

            dispatched = true;

            // Execute actual MCP tool.

            const result = await client.callTool(
              toolName,

              validatedArgs,
            );

            // Handle failed MCP tool execution.

            if (result.isError) {
              guard.recordFailure(toolName);

              options.onTrace?.({
                toolName,

                status: "failed",

                durationMs: Date.now() - startTime,
              });

              return {
                success: false,

                content: sanitizeMcpContent(result.content),
              };
            }

            options.abortSignal?.throwIfAborted();

            executionOptions.abortSignal?.throwIfAborted();

            // ==========================================
            // SECURE ORDER PREVIEW
            // ==========================================

            if (toolName === "preview_order") {
              const preview = extractPreviewEvent(result);

              if (!preview) {
                throw new ToolGuardError(
                  "INVALID_PREVIEW",

                  "Unable to verify the order preview.",
                );
              }

              options.onPreview?.(preview);
            }

            // ==========================================
            // SANITIZE UNTRUSTED MCP DATA
            // ==========================================

            const sanitizedContent = sanitizeMcpContent(result.content);

            // ==========================================
            // STRUCTURED FOOD RESULTS
            // ==========================================

            if (
              options.onFoodResults &&
              (toolName === "search_restaurants" || toolName === "get_menu")
            ) {
              const foodResults = extractFoodResults(
                toolName,

                sanitizedContent,
              );

              if (foodResults) {
                options.onFoodResults(foodResults);
              }
            }

            // Notify frontend that tool execution completed.

            options.onTrace?.({
              toolName,

              status: "completed",

              durationMs: Date.now() - startTime,
            });

            // Return sanitized tool results to Gemini.

            return {
              success: true,

              content: sanitizedContent,
            };
          } catch (error) {
            // Prevent unsafe mutation retries.

            if (dispatched && isStateChangingTool(toolName)) {
              guard.recordFailure(toolName);
            }

            options.onTrace?.({
              toolName,

              status: "failed",

              durationMs: Date.now() - startTime,
            });

            // Handle known safety guard errors.

            if (error instanceof ToolGuardError) {
              return {
                success: false,

                code: error.code,

                message: error.message,
              };
            }

            // Return safe generic error.

            return {
              success: false,

              code: "TOOL_EXECUTION_FAILED",

              message:
                "The tool could not complete safely. Review the current state before attempting another change.",
            };
          }
        });
      },
    });
  }

  return tools;
}
