import { z } from "zod";

export const chatRequestSchema = z
  .object({
    message: z
      .string()
      .trim()
      .min(1, "Message cannot be empty")
      .max(4000, "Message is too long"),

    conversationId: z.uuid().optional(),
  })
  .strict();

export const chatParamsSchema = z
  .object({
    conversationId: z.uuid(),
  })
  .strict();

export type ChatRequestInput = z.infer<typeof chatRequestSchema>;
