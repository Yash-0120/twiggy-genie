import { z } from "zod";

const previewResultSchema = z.object({
  confirmationId: z.string().regex(/^[a-f0-9]{64}$/),

  status: z.literal("AWAITING_CONFIRMATION"),

  pricing: z.object({
    totalAmount: z.number().int().positive(),
  }),

  confirmation: z.object({
    required: z.literal(true),

    confirmed: z.literal(false),

    requiresExtraApproval: z.boolean(),

    expiresAt: z.iso.datetime({
      offset: true,
    }),
  }),

  cartVersion: z.number().int().positive(),
});

export interface GeniePreviewEvent {
  confirmationId: string;

  totalAmount: number;

  requiresExtraApproval: boolean;

  expiresAt: string;

  cartVersion: number;
}

export function extractPreviewEvent(result: unknown): GeniePreviewEvent | null {
  const envelope = z
    .object({
      isError: z.boolean().optional(),

      content: z.array(z.unknown()),
    })
    .safeParse(result);

  if (!envelope.success || envelope.data.isError) {
    return null;
  }

  for (const item of envelope.data.content) {
    const textContent = z
      .object({
        type: z.literal("text"),

        text: z.string(),
      })
      .safeParse(item);

    if (!textContent.success) {
      continue;
    }

    let data: unknown;

    try {
      data = JSON.parse(textContent.data.text);
    } catch {
      continue;
    }

    const preview = previewResultSchema.safeParse(data);

    if (!preview.success) {
      continue;
    }

    return {
      confirmationId: preview.data.confirmationId,

      totalAmount: preview.data.pricing.totalAmount,

      requiresExtraApproval: preview.data.confirmation.requiresExtraApproval,

      expiresAt: preview.data.confirmation.expiresAt,

      cartVersion: preview.data.cartVersion,
    };
  }

  return null;
}
    