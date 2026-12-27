import { z } from "zod";

import { dietSchema, allergensSchema, citySchema } from "./auth.validator.js";

// Validate evaluation token requests
export const evalTokenSchema = z.strictObject({
  diet: dietSchema,

  allergens: allergensSchema,

  city: citySchema,

  budget: z
    .number()
    .int("Budget must be an integer")
    .positive("Budget must be greater than zero")
    .max(100000, "Budget must not exceed 100000"),
});

// Generate TypeScript type from the schema
export type EvalTokenInput = z.infer<typeof evalTokenSchema>;
