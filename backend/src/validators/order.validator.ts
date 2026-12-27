import { z } from "zod";

// Validate delivery address ID.
export const orderAddressIdSchema = z.number().int().min(1).max(2147483647);

// Validate secure confirmation ID.
export const confirmationIdSchema = z
  .string()
  .regex(/^[a-f0-9]{64}$/, "Invalid confirmation ID format");

// Validate order preview request.
export const previewOrderSchema = z.strictObject({
  addressId: orderAddressIdSchema.optional(),
});

// Validate explicit order approval.
export const confirmOrderSchema = z.strictObject({
  confirmationId: confirmationIdSchema,

  approved: z.literal(true),
});

// Validate additional high-value order approval.
export const confirmExtraOrderSchema = z.strictObject({
  confirmationId: confirmationIdSchema,

  approved: z.literal(true),
});

// Validate order placement request.
export const placeOrderSchema = z.strictObject({
  confirmationId: confirmationIdSchema,
});

// Validate order ID from URL parameters.
export const orderIdSchema = z
  .string()
  .regex(/^[1-9]\d*$/, "Invalid order ID")
  .transform(Number)
  .pipe(z.number().int().min(1).max(2147483647));

// Validate pagination parameters.
const integerQuerySchema = z
  .string()
  .trim()
  .regex(/^\d+$/, "Must be a valid integer")
  .transform(Number);

// Supported order statuses.
export const orderStatusSchema = z.enum([
  "PLACED",
  "ACCEPTED",
  "PREPARING",
  "OUT_FOR_DELIVERY",
  "DELIVERED",
  "CANCELLED",
]);

// Validate order history filters.
export const orderHistorySchema = z.strictObject({
  status: orderStatusSchema.optional(),

  page: integerQuerySchema.pipe(z.number().int().min(1).max(10000)).default(1),

  limit: integerQuerySchema.pipe(z.number().int().min(1).max(50)).default(10),
});

// Export validated input types.
export type PreviewOrderInput = z.infer<typeof previewOrderSchema>;

export type ConfirmOrderInput = z.infer<typeof confirmOrderSchema>;

export type ConfirmExtraOrderInput = z.infer<typeof confirmExtraOrderSchema>;

export type PlaceOrderInput = z.infer<typeof placeOrderSchema>;

export type OrderHistoryInput = z.infer<typeof orderHistorySchema>;

export type OrderStatus = z.infer<typeof orderStatusSchema>;
