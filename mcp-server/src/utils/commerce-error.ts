export class CommerceApiError extends Error {
  public readonly statusCode: number;
  public readonly code: string;

  constructor(
    message: string,
    statusCode: number,
    code = "COMMERCE_API_ERROR",
  ) {
    super(message);

    this.name = "CommerceApiError";
    this.statusCode = statusCode;
    this.code = code;

    Error.captureStackTrace(this, CommerceApiError);
  }
}
