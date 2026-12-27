const BLOCKED_FIELDS = new Set([
  "description",
  "password",
  "passwordhash",
  "token",
  "accesstoken",
  "refreshtoken",
  "authorization",
  "jwtsecret",
  "secret",
  "email",
  "addressline",
  "deliveryaddress",
  "deliverylat",
  "deliverylng",
  "pincode",
  "reason",
  "__proto__",
  "constructor",
  "prototype",
]);

const MAX_DEPTH = 20;

function normalizeFieldName(key: string): string {
  return key.toLowerCase().replace(/[_-]/g, "");
}

export function sanitizeResponse(value: unknown, depth = 0): unknown {
  if (depth > MAX_DEPTH) {
    return null;
  }

  if (value === null || value === undefined || typeof value === "boolean") {
    return value;
  }

  if (typeof value === "number") {
    return Number.isFinite(value) ? value : null;
  }

  if (typeof value === "string") {
    return value;
  }

  if (Array.isArray(value)) {
    return value.map((item) => sanitizeResponse(item, depth + 1));
  }

  if (typeof value === "object") {
    const sanitized: Record<string, unknown> = Object.create(null);

    for (const [key, item] of Object.entries(value)) {
      const normalizedKey = normalizeFieldName(key);

      if (
        BLOCKED_FIELDS.has(key.toLowerCase()) ||
        BLOCKED_FIELDS.has(normalizedKey)
      ) {
        continue;
      }

      sanitized[key] = sanitizeResponse(item, depth + 1);
    }

    return sanitized;
  }

  return null;
}

