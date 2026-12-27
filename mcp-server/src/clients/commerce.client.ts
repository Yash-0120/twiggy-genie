import { env } from "../config/env.js";

import type {
  CommerceRequestOptions,
  QueryValue,
} from "../types/commerce.types.js";

import { CommerceApiError } from "../utils/commerce-error.js";

export class CommerceClient {
  private readonly token: string;

  constructor(token: string) {
    if (typeof token !== "string" || !token.trim() || /\s/.test(token)) {
      throw new CommerceApiError(
        "Authentication token is required",
        401,
        "AUTHENTICATION_REQUIRED",
      );
    }

    this.token = token;
  }

  private buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    if (
      !path.startsWith("/") ||
      path.startsWith("//") ||
      !/^\/[a-zA-Z0-9/_-]+$/.test(path)
    ) {
      throw new CommerceApiError(
        "Invalid Commerce API path",
        400,
        "INVALID_API_PATH",
      );
    }

    const url = new URL(`${env.COMMERCE_API_URL}${path}`);

    if (query) {
      for (const [key, value] of Object.entries(query)) {
        if (value !== undefined) {
          url.searchParams.set(key, String(value));
        }
      }
    }

    return url;
  }

  async request<T>(
    path: string,
    options: CommerceRequestOptions = {},
  ): Promise<T> {
    const method = options.method ?? "GET";

    const url = this.buildUrl(path, options.query);

    const headers: Record<string, string> = {
      Authorization: `Bearer ${this.token}`,
      Accept: "application/json",
    };

    if (options.body !== undefined) {
      headers["Content-Type"] = "application/json";
    }

    try {
      const response = await fetch(url, {
        method,
        headers,

        body:
          options.body !== undefined ? JSON.stringify(options.body) : undefined,

        signal: AbortSignal.timeout(env.COMMERCE_API_TIMEOUT_MS),

        redirect: "error",
        cache: "no-store",
      });

      let payload: unknown;

      try {
        payload = await response.json();
      } catch (error) {
        if (
          error instanceof Error &&
          ["TimeoutError", "AbortError"].includes(error.name)
        ) {
          throw error;
        }

        throw new CommerceApiError(
          "Commerce backend returned an invalid response",
          502,
          "INVALID_BACKEND_RESPONSE",
        );
      }

      if (
        typeof payload !== "object" ||
        payload === null ||
        Array.isArray(payload)
      ) {
        throw new CommerceApiError(
          "Unexpected Commerce API response",
          502,
          "INVALID_BACKEND_RESPONSE",
        );
      }

      const result = payload as Record<string, unknown>;

      if (!response.ok || result.success === false) {
        const message =
          response.status >= 500
            ? "Commerce backend encountered an error"
            : typeof result.message === "string"
              ? result.message
              : "Commerce API request failed";

        throw new CommerceApiError(
          message,
          response.ok ? 502 : response.status,
          "COMMERCE_REQUEST_FAILED",
        );
      }

      if (result.success !== true || !Object.hasOwn(result, "data")) {
        throw new CommerceApiError(
          "Unexpected Commerce API response format",
          502,
          "INVALID_BACKEND_RESPONSE",
        );
      }

      return result.data as T;
    } catch (error) {
      if (error instanceof CommerceApiError) {
        throw error;
      }

      if (
        error instanceof Error &&
        ["TimeoutError", "AbortError"].includes(error.name)
      ) {
        throw new CommerceApiError(
          "Commerce backend request timed out",
          504,
          "COMMERCE_TIMEOUT",
        );
      }

      throw new CommerceApiError(
        "Unable to communicate with Commerce backend",
        503,
        "COMMERCE_UNAVAILABLE",
      );
    }
  }

  get<T>(path: string, query?: Record<string, QueryValue>): Promise<T> {
    return this.request<T>(path, {
      method: "GET",
      query,
    });
  }

  post<T>(path: string, body?: unknown): Promise<T> {
    return this.request<T>(path, {
      method: "POST",
      body,
    });
  }

  patch<T>(path: string, body: unknown): Promise<T> {
    return this.request<T>(path, {
      method: "PATCH",
      body,
    });
  }

  delete<T>(path: string): Promise<T> {
    return this.request<T>(path, {
      method: "DELETE",
    });
  }
}
