import "dotenv/config";

import { z } from "zod";

import { classifyAiError, logSafeAiError } from "./ai-errors.js";

import type { ToolExecutionGuard } from "./tool-guard.js";

const fallbackConfigSchema = z.object({
  enabled: z.enum(["true", "false"]).default("false"),

  model: z.string().trim().min(1).max(100).default("gemini-3.5-flash"),
});

const fallbackConfig = fallbackConfigSchema.parse({
  enabled: process.env.AI_FALLBACK_ENABLED,

  model: process.env.GEMINI_FALLBACK_MODEL,
});

export interface ModelFallbackOptions<T> {
  primaryModel: string;

  guard: ToolExecutionGuard;

  execute: (modelName: string) => Promise<T>;

  hasEmittedResponse?: () => boolean;

  abortSignal?: AbortSignal;
}

export interface ModelFallbackResult<T> {
  result: T;

  model: string;

  fallbackUsed: boolean;
}

export async function executeWithModelFallback<T>(
  options: ModelFallbackOptions<T>,
): Promise<ModelFallbackResult<T>> {
  options.abortSignal?.throwIfAborted();

  try {
    const result = await options.execute(options.primaryModel);

    return {
      result,
      model: options.primaryModel,
      fallbackUsed: false,
    };
  } catch (error) {
    const classified = classifyAiError(error);

    logSafeAiError(error);

    const canFallback =
      fallbackConfig.enabled === "true" &&
      fallbackConfig.model !== options.primaryModel &&
      classified.retryable &&
      options.guard.canSafelyRetry &&
      !(options.hasEmittedResponse?.() ?? false) &&
      !options.abortSignal?.aborted;

    if (!canFallback) {
      throw error;
    }

    console.warn("[GENIE AI FALLBACK]", {
      from: options.primaryModel,

      to: fallbackConfig.model,

      reason: classified.code,
    });

    options.abortSignal?.throwIfAborted();

    const result = await options.execute(fallbackConfig.model);

    return {
      result,

      model: fallbackConfig.model,

      fallbackUsed: true,
    };
  }
}
