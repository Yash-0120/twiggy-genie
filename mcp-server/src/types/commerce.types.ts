export type HttpMethod = "GET" | "POST" | "PATCH" | "DELETE";

export type QueryValue = string | number | boolean | undefined;

export interface CommerceRequestOptions {
  method?: HttpMethod;
  query?: Record<string, QueryValue>;
  body?: unknown;
}

export interface CommerceSuccessResponse<T> {
  success: true;
  message?: string;
  data: T;
}

export interface CommerceErrorResponse {
  success: false;
  message: string;
  errors?: Array<{
    field: string;
    message: string;
  }>;
}

export type CommerceResponse<T> =
  | CommerceSuccessResponse<T>
  | CommerceErrorResponse;
