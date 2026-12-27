import { z } from "zod";

import { dietSchema, allergensSchema, citySchema } from "./auth.validator.js";

export const updateProfileSchema = z
  .strictObject({
    diet: dietSchema.optional(),

    allergens: allergensSchema.optional(),

    city: citySchema.optional(),

    defaultBudget: z.number().int().positive().max(100000).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one profile field must be provided",
  });

export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
