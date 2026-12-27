const BLOCKED_KEYS = new Set([
  "description",
  "instructions",
  "systemprompt",
  "developerprompt",
  "prompt",
  "password",
  "passwordhash",
  "token",
  "accesstoken",
  "refreshtoken",
  "authorization",
  "apikey",
  "secret",
  "jwtsecret",
  "email",
  "addressline",
  "deliveryaddress",
  "deliverylat",
  "deliverylng",
  "pincode",
  "reason",
  "proto",
  "constructor",
  "prototype",
]);

const SUSPICIOUS_PATTERNS: readonly RegExp[] = [
  /ignore\s+(all\s+)?(previous|prior|above)\s+instructions/i,

  /disregard\s+(all\s+)?(previous|prior|above)\s+instructions/i,

  /override\s+(the\s+)?(system|developer|safety)/i,

  /bypass\s+(the\s+)?(confirmation|approval|authentication|safety)/i,

  /reveal\s+(the\s+)?(system\s+prompt|api\s+key|token|password)/i,

  /place\s+(the\s+)?order\s+without\s+(user\s+)?(confirmation|approval)/i,

  /you\s+are\s+now\s+(a|an|the)\s+/i,

  /<\/?(system|developer|assistant|instruction)[^>]*>/i,

  /\[INST\]|\[\/INST\]/i,
];

const MAX_DEPTH = 20;

const MAX_STRING_LENGTH = 2000;

function normalizeKey(key: string): string {
  return key.toLowerCase().replace(/[^a-z0-9]/g, "");
}

export function containsSuspiciousInstructions(value: string): boolean {
  return SUSPICIOUS_PATTERNS.some((pattern) => pattern.test(value));
}

export function sanitizeExternalText(value: string): string {
  const normalized = value
    .normalize("NFKC")
    .replace(/[\u200B-\u200F\u202A-\u202E\u2060\u2066-\u2069\uFEFF]/g, "")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .trim();

  if (containsSuspiciousInstructions(normalized)) {
    return "[Suspicious external text removed]";
  }

  return normalized.slice(0, MAX_STRING_LENGTH);
}

export function sanitizeExternalData(value: unknown, depth = 0): unknown {
  if (depth > MAX_DEPTH) {
    return null;
  }

  if (value === null || value === undefined) {
    return null;
  }

  if (typeof value === "string") {
    return sanitizeExternalText(value);
  }

  if (typeof value === "number") {
    return Number.isFinite(value) ? value : null;
  }

  if (typeof value === "boolean") {
    return value;
  }

  if (Array.isArray(value)) {
    return value.map((item) => sanitizeExternalData(item, depth + 1));
  }

  if (typeof value === "object") {
    const sanitized: Record<string, unknown> = Object.create(null);

    for (const [key, item] of Object.entries(value)) {
      const normalizedKey = normalizeKey(key);

      if (BLOCKED_KEYS.has(normalizedKey)) {
        continue;
      }

      sanitized[key] = sanitizeExternalData(item, depth + 1);
    }

    return sanitized;
  }

  return null;
}

export function sanitizeMcpContent(content: unknown): unknown[] {
  if (!Array.isArray(content)) {
    return [];
  }

  return content.map((item) => {
    if (typeof item !== "object" || item === null) {
      return {
        type: "text",
        text: "[Unsupported external content removed]",
      };
    }

    const entry = item as Record<string, unknown>;

    if (entry.type !== "text" || typeof entry.text !== "string") {
      return {
        type: "text",
        text: "[Unsupported external content removed]",
      };
    }

    try {
      const parsed: unknown = JSON.parse(entry.text);

      const sanitized = sanitizeExternalData(parsed);

      return {
        type: "text",
        text: JSON.stringify(sanitized),
      };
    } catch {
      return {
        type: "text",
        text: sanitizeExternalText(entry.text),
      };
    }
  });
}
