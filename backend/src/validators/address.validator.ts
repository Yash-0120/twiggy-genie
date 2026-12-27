import { z } from "zod";
import { citySchema } from "./auth.validator.js";

// Reusable address fields
const addressFields = {
  label: z
    .string()
    .trim()
    .min(2, "Label must contain at least 2 characters")
    .max(50),

  addressLine: z
    .string()
    .trim()
    .min(10, "Address must contain at least 10 characters")
    .max(500),

  city: citySchema,

  pincode: z.string().regex(/^[1-9][0-9]{5}$/, "Invalid Indian pincode"),

  lat: z.number().min(-90).max(90),

  lng: z.number().min(-180).max(180),
};

// Create address validation
export const createAddressSchema = z.strictObject({
  ...addressFields,
  isDefault: z.boolean().default(false),
});

// Update address validation
export const updateAddressSchema = z
  .strictObject(addressFields)
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one address field must be provided",
  });

// Address ID validation
export const addressIdSchema = z
  .string()
  .regex(/^[1-9][0-9]*$/, "Invalid address ID")
  .transform(Number)
  .pipe(z.number().int().positive().max(2147483647));

// TypeScript types
export type CreateAddressInput = z.infer<typeof createAddressSchema>;

export type UpdateAddressInput = z.infer<typeof updateAddressSchema>;
