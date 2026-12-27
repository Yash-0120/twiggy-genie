import { z } from "zod";

// Supported cities
export const citySchema = z.enum([
  "Bengaluru",
  "Mumbai",
  "Delhi",
  "Hyderabad",
  "Pune",
  "Chennai",
]);

// Supported dietary preferences
export const dietSchema = z.enum(["veg", "jain", "eggetarian", "nonveg"]);

// Supported allergens
export const allergenSchema = z.enum([
  "gluten",
  "tree_nut",
  "peanut",
  "soy",
  "dairy",
  "egg",
  "shellfish",
]);

// Prevent duplicate allergens
export const allergensSchema = z
  .array(allergenSchema)
  .max(7)
  .refine((allergens) => new Set(allergens).size === allergens.length, {
    message: "Duplicate allergens are not allowed",
  });

// Email validation
const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .max(254)
  .pipe(z.email("Invalid email address"));

// Password validation
const passwordSchema = z
  .string()
  .min(8, "Password must contain at least 8 characters")
  .refine((password) => Buffer.byteLength(password, "utf8") <= 72, {
    message: "Password must not exceed 72 UTF-8 bytes",
  });

// Registration validation
export const registerSchema = z.strictObject({
  name: z
    .string()
    .trim()
    .min(2, "Name must contain at least 2 characters")
    .max(100),

  email: emailSchema,
  password: passwordSchema,
  diet: dietSchema,
  allergens: allergensSchema,
  city: citySchema,

  defaultBudget: z.number().int().positive().max(100000).default(500),
});

// Login validation
export const loginSchema = z.strictObject({
  email: emailSchema,
  password: passwordSchema,
});

// TypeScript types
export type RegisterInput = z.infer<typeof registerSchema>;

export type LoginInput = z.infer<typeof loginSchema>;
