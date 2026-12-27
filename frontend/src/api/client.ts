import axios from "axios";

import { appConfig } from "../config/app.config";

import type { ApiErrorResponse } from "../types/api.types";

let accessToken: string | null = null;

let unauthorizedHandler: (() => void) | null = null;

export function setAccessToken(token: string | null): void {
  accessToken = token;
}

export function setUnauthorizedHandler(handler: () => void): void {
  unauthorizedHandler = handler;
}

export const apiClient = axios.create({
  baseURL: appConfig.apiBaseUrl,

  timeout: appConfig.apiTimeout,

  headers: {
    "Content-Type": "application/json",
    Accept: "application/json",
  },
});

apiClient.interceptors.request.use((config) => {
  if (accessToken) {
    config.headers.Authorization = `Bearer ${accessToken}`;
  }

  return config;
});

apiClient.interceptors.response.use(
  (response) => response,

  (error: unknown) => {
    if (
      axios.isAxiosError(error) &&
      error.response?.status === 401 &&
      accessToken
    ) {
      const requestToken = error.config?.headers?.Authorization;

      if (requestToken === `Bearer ${accessToken}`) {
        unauthorizedHandler?.();
      }
    }

    return Promise.reject(error);
  },
);

export function getApiErrorMessage(error: unknown): string {
  if (axios.isAxiosError<ApiErrorResponse>(error)) {
    if (error.code === "ECONNABORTED") {
      return "Request timed out. Please try again.";
    }

    if (!error.response) {
      return "Unable to connect to Twiggy. Please check your connection.";
    }

    return (
      error.response.data?.message || "Something went wrong. Please try again."
    );
  }

  return "An unexpected error occurred.";
}
