import { APICallError } from "ai";

export interface SafeAiError {
  code: string;

  message: string;

  statusCode: number;

  retryable: boolean;
}

export function classifyAiError(error: unknown): SafeAiError {
  if (APICallError.isInstance(error)) {
    const status = error.statusCode;

    switch (status) {
      case 429:
        return {
          code: "AI_RATE_LIMITED",
          message: "Genie is temporarily busy. Please try again shortly.",
          statusCode: 429,
          retryable: true,
        };

      case 500:
      case 502:
      case 503:
      case 504:
        return {
          code: "AI_PROVIDER_UNAVAILABLE",
          message: "The AI service is temporarily unavailable.",
          statusCode: 503,
          retryable: error.isRetryable,
        };

      case 401:
      case 403:
        return {
          code: "AI_CONFIGURATION_ERROR",
          message: "The AI service is currently unavailable.",
          statusCode: 503,
          retryable: false,
        };

      case 404:
        return {
          code: "AI_MODEL_UNAVAILABLE",
          message: "The configured AI model is unavailable.",
          statusCode: 503,
          retryable: false,
        };

      case 400:
        return {
          code: "AI_PROVIDER_REQUEST_ERROR",
          message: "Genie could not process the request.",
          statusCode: 502,
          retryable: false,
        };
    }
  }

  if (
    error instanceof Error &&
    (error.name === "AbortError" || error.name === "TimeoutError")
  ) {
    return {
      code: "AI_REQUEST_INTERRUPTED",
      message: "The AI request was interrupted or timed out.",
      statusCode: 504,
      retryable: false,
    };
  }

  return {
    code: "AI_EXECUTION_FAILED",
    message: "Genie could not complete the request safely.",
    statusCode: 500,
    retryable: false,
  };
}

export function logSafeAiError(error: unknown): void {
  const classified = classifyAiError(error);

  console.error("[GENIE AI ERROR]", {
    code: classified.code,

    statusCode: classified.statusCode,

    retryable: classified.retryable,

    providerStatus: APICallError.isInstance(error)
      ? error.statusCode
      : undefined,
  });
}
