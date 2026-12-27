import type { Request, Response, NextFunction } from "express";

import { z } from "zod";

import { AppError } from "../utils/app-error.js";

import { generateToken } from "../utils/jwt.js";

import { placeOrderSchema } from "../validators/order.validator.js";

import { createGenieMcpClient, type GenieMcpClient } from "../ai/mcp.client.js";

const toolErrorSchema = z.object({
  message: z.string(),

  statusCode: z.number().int().min(400).max(599),
});

const placedOrderSchema = z
  .object({
    orderId: z.number().int().positive(),

    status: z.literal("PLACED"),

    cartCleared: z.literal(true),
  })
  .passthrough();

export async function placeConfirmedChatOrder(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  let client: GenieMcpClient | undefined;

  try {
    if (!req.user) {
      throw new AppError("Authentication required", 401);
    }

    if (req.user.scope !== "user") {
      throw new AppError("Order placement requires a user session", 403);
    }

    const input = placeOrderSchema.parse(req.body);

    const mcpToken = generateToken(req.user.userId, "mcp");

    client = await createGenieMcpClient(mcpToken);

    const result = await client.callTool("place_order", {
      confirmationId: input.confirmationId,
    });

    const content = result.content;

    if (!Array.isArray(content)) {
      throw new AppError(
        "Unable to verify order result. Check order history.",
        502,
      );
    }

    const textContent = content.find((item) => item.type === "text");

    if (!textContent || typeof textContent.text !== "string") {
      throw new AppError(
        "Unable to verify order result. Check order history.",
        502,
      );
    }

    let data: unknown;

    try {
      data = JSON.parse(textContent.text);
    } catch {
      throw new AppError("Invalid order response. Check order history.", 502);
    }

    if (result.isError) {
      const parsed = toolErrorSchema.safeParse(data);

      if (parsed.success) {
        throw new AppError(
          parsed.data.statusCode >= 500
            ? "Order outcome uncertain. Check order history."
            : parsed.data.message,
          parsed.data.statusCode,
        );
      }

      throw new AppError(
        "Unable to verify order result. Check order history.",
        502,
      );
    }

    const order = placedOrderSchema.safeParse(data);

    if (!order.success) {
      throw new AppError(
        "Unable to verify order result. Check order history.",
        502,
      );
    }

    res.setHeader("Cache-Control", "no-store");

    res.status(201).json({
      success: true,

      message: "Order placed successfully",

      data: order.data,
    });
  } catch (error) {
    next(error);
  } finally {
    await client?.close();
  }
}
