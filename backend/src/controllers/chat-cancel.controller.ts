import type { Request, Response, NextFunction } from "express";

import { z } from "zod";

import { AppError } from "../utils/app-error.js";

import { generateToken } from "../utils/jwt.js";

import { createGenieMcpClient, type GenieMcpClient } from "../ai/mcp.client.js";

const cancelRequestSchema = z
  .object({
    orderId: z.number().int().positive().max(2147483647),

    reason: z.string().trim().min(3).max(300).optional(),
  })
  .strict();

const toolErrorSchema = z.object({
  message: z.string(),

  statusCode: z.number().int().min(400).max(599),
});

const cancelledOrderSchema = z
  .object({
    orderId: z.number().int().positive(),

    status: z.literal("CANCELLED"),
  })
  .passthrough();

export async function cancelChatOrder(
  req: Request,

  res: Response,

  next: NextFunction,
): Promise<void> {
  let client: GenieMcpClient | undefined;

  let dispatched = false;

  try {
    if (!req.user) {
      throw new AppError("Authentication required", 401);
    }

    if (req.user.scope !== "user") {
      throw new AppError("Order cancellation requires a user session", 403);
    }

    const input = cancelRequestSchema.parse(req.body);

    const mcpToken = generateToken(req.user.userId, "mcp");

    client = await createGenieMcpClient(mcpToken);

    dispatched = true;

    const result = await client.callTool("cancel_order", input);

    if (!Array.isArray(result.content)) {
      throw new AppError(
        "Unable to verify cancellation. Check order status.",
        502,
      );
    }

    const textContent = result.content.find((item) => item.type === "text");

    if (!textContent || typeof textContent.text !== "string") {
      throw new AppError(
        "Unable to verify cancellation. Check order status.",
        502,
      );
    }

    let data: unknown;

    try {
      data = JSON.parse(textContent.text);
    } catch {
      throw new AppError(
        "Invalid cancellation response. Check order status.",
        502,
      );
    }

    if (result.isError) {
      const parsed = toolErrorSchema.safeParse(data);

      if (parsed.success) {
        throw new AppError(
          parsed.data.statusCode >= 500
            ? "Cancellation outcome uncertain. Check order status."
            : parsed.data.message,

          parsed.data.statusCode,
        );
      }

      throw new AppError(
        "Unable to verify cancellation. Check order status.",
        502,
      );
    }

    const cancelled = cancelledOrderSchema.safeParse(data);

    if (!cancelled.success || cancelled.data.orderId !== input.orderId) {
      throw new AppError(
        "Unable to verify cancellation. Check order status.",
        502,
      );
    }

    res.setHeader("Cache-Control", "no-store");

    res.status(200).json({
      success: true,

      message: "Order cancelled successfully",

      data: cancelled.data,
    });
  } catch (error) {
    if (dispatched && !(error instanceof AppError)) {
      next(
        new AppError(
          "Cancellation outcome uncertain. Check order status before trying again.",

          502,
        ),
      );
    } else {
      next(error);
    }
  } finally {
    try {
      await client?.close();
    } catch {
      console.warn("[GENIE] MCP cleanup failed");
    }
  }
}
