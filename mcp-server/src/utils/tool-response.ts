import { CommerceApiError } from "./commerce-error.js";

import { sanitizeResponse } from "./sanitize-response.js";

export function toolSuccess(data: unknown) {
  const sanitizedData = sanitizeResponse(data);

  return {
    content: [
      {
        type: "text" as const,
        text: JSON.stringify(sanitizedData ?? null),
      },
    ],
  };
}

export function toolError(error: unknown) {
  if (error instanceof CommerceApiError) {
    const message =
      error.statusCode >= 500
        ? "Commerce service temporarily unavailable"
        : error.message;

    return {
      isError: true,
      content: [
        {
          type: "text" as const,
          text: JSON.stringify({
            success: false,
            code: error.code,
            statusCode: error.statusCode,
            message,
          }),
        },
      ],
    };
  }

  return {
    isError: true,
    content: [
      {
        type: "text" as const,
        text: JSON.stringify({
          success: false,
          code: "TOOL_EXECUTION_FAILED",
          message: "Unable to complete the requested operation",
        }),
      },
    ],
  };
}
