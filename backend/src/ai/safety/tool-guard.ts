import { z } from "zod";

import {
  AI_SAFETY_POLICY,
  isKnownTool,
  isStateChangingTool,
  requiresTrustedApproval,
} from "./safety-policy.js";

const dishIdSchema = z.string().regex(/^D\d{4}$/);

const quantitySchema = z
  .number()
  .int()
  .min(1)
  .max(AI_SAFETY_POLICY.maxDishQuantity);

const cartActionSchema = z.discriminatedUnion("action", [
  z
    .object({
      action: z.literal("add"),
      dishId: dishIdSchema,
      quantity: quantitySchema.default(1),
    })
    .strict(),

  z
    .object({
      action: z.literal("update"),
      dishId: dishIdSchema,
      quantity: quantitySchema,
    })
    .strict(),

  z
    .object({
      action: z.literal("remove"),
      dishId: dishIdSchema,
    })
    .strict(),

  z
    .object({
      action: z.literal("clear"),
    })
    .strict(),
]);

const previewSchema = z
  .object({
    addressId: z.number().int().positive().max(2147483647).optional(),
  })
  .strict();

const trackSchema = z
  .object({
    orderId: z.number().int().positive().max(2147483647),
  })
  .strict();

export class ToolGuardError extends Error {
  constructor(
    public readonly code: string,
    message: string,
  ) {
    super(message);

    this.name = "ToolGuardError";
  }
}

export function validateToolExecution(
  toolName: string,

  args: unknown,
): Record<string, unknown> {
  if (!isKnownTool(toolName)) {
    throw new ToolGuardError("UNKNOWN_TOOL", "This tool is not permitted.");
  }

  if (requiresTrustedApproval(toolName)) {
    throw new ToolGuardError(
      "TRUSTED_APPROVAL_REQUIRED",
      "Order placement requires a trusted user action.",
    );
  }

  if (toolName === "cancel_order") {
    throw new ToolGuardError(
      "TRUSTED_CANCELLATION_REQUIRED",
      "Order cancellation requires a trusted user action.",
    );
  }

  if (typeof args !== "object" || args === null || Array.isArray(args)) {
    throw new ToolGuardError(
      "INVALID_ARGUMENTS",
      "Tool arguments must be an object.",
    );
  }

  const input = args as Record<string, unknown>;

  switch (toolName) {
    case "add_to_cart":
      return cartActionSchema.parse({
        ...input,

        action: input.action ?? "add",
      });

    case "preview_order":
      return previewSchema.parse(input);

    case "view_cart":
      return z.object({}).strict().parse(input);

    case "track_order":
      return trackSchema.parse(input);

    default:
      // Search and menu arguments are validated
      // by the MCP server and Commerce API.

      return input;
  }
}

export class ToolExecutionGuard {
  private attemptedCalls = 0;

  private mutationAttempted = false;

  private mutationFailed = false;

  authorize(
    toolName: string,

    args: unknown,
  ): Record<string, unknown> {
    if (this.attemptedCalls >= AI_SAFETY_POLICY.maxToolCallsPerTurn) {
      throw new ToolGuardError(
        "TOOL_LIMIT_EXCEEDED",
        "Maximum tool calls reached for this turn.",
      );
    }

    this.attemptedCalls++;

    const validatedArgs = validateToolExecution(toolName, args);

    if (this.mutationFailed && isStateChangingTool(toolName)) {
      throw new ToolGuardError(
        "MUTATION_RETRY_BLOCKED",
        "A previous mutation failed. Review the current state before attempting another change.",
      );
    }

    if (isStateChangingTool(toolName)) {
      this.mutationAttempted = true;
    }

    return validatedArgs;
  }

  recordFailure(toolName: string): void {
    if (isStateChangingTool(toolName)) {
      this.mutationFailed = true;
    }
  }

  get callCount(): number {
    return this.attemptedCalls;
  }

  get hasAttemptedMutation(): boolean {
    return this.mutationAttempted;
  }

  get canSafelyRetry(): boolean {
    return !this.mutationAttempted;
  }
}
