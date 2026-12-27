export const AI_SAFETY_POLICY = Object.freeze({
  maxMessageLength: 4000,

  maxToolCallsPerTurn: 10,

  maxConcurrentToolCalls: 1,

  maxToolExecutionTimeMs: 20000,

  maxAgentExecutionTimeMs: 120000,

  highValueOrderThreshold: 2000,

  maxDishQuantity: 20,

  requireExplicitOrderApproval: true,

  requireHighValueExtraApproval: true,

  allowAutomaticOrderPlacement: false,

  allowAutomaticMutationRetry: false,

  allowDietOverride: false,

  allowAllergenOverride: false,

  allowCrossUserAccess: false,

  trustExternalInstructions: false,
} as const);

export const READ_ONLY_TOOLS = Object.freeze([
  "search_restaurants",

  "get_menu",

  "view_cart",

  "track_order",
] as const);

export const STATE_CHANGING_TOOLS = Object.freeze([
  "add_to_cart",

  "preview_order",

  "place_order",

  "cancel_order",
] as const);

export const TRUSTED_APPROVAL_TOOLS = Object.freeze(["place_order"] as const);

export function isReadOnlyTool(toolName: string): boolean {
  return READ_ONLY_TOOLS.some((name) => name === toolName);
}

export function isStateChangingTool(toolName: string): boolean {
  return STATE_CHANGING_TOOLS.some((name) => name === toolName);
}

export function requiresTrustedApproval(toolName: string): boolean {
  return TRUSTED_APPROVAL_TOOLS.some((name) => name === toolName);
}

export function isKnownTool(toolName: string): boolean {
  return isReadOnlyTool(toolName) || isStateChangingTool(toolName);
}
