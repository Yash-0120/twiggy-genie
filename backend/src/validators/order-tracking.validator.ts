import { z } from "zod";

import { orderIdSchema } from "./order.validator.js";

export const trackingOrderIdSchema = orderIdSchema;

export const cancelOrderSchema = z.strictObject({
  reason: z
    .string()
    .trim()
    .min(3, "Cancellation reason must contain at least 3 characters")
    .max(300, "Cancellation reason cannot exceed 300 characters")
    .optional(),
});

export const orderEventsQuerySchema = z.strictObject({});

export type CancelOrderInput = z.infer<typeof cancelOrderSchema>;
