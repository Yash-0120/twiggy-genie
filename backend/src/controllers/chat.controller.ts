import type { Request, Response, NextFunction } from "express";

import { ZodError } from "zod";

import { classifyAiError, logSafeAiError } from "../ai/safety/ai-errors.js";

import { generateToken } from "../utils/jwt.js";
import { AppError } from "../utils/app-error.js";

import {
  chatRequestSchema,
  chatParamsSchema,
} from "../validators/chat.validator.js";

import { runGenieAgent } from "../ai/genie.agent.js";

import { streamGenieAgent } from "../ai/genie.stream.js";

import { conversationService } from "../ai/conversation.service.js";

import type { GenieStreamEvent } from "../ai/stream.types.js";

// ==========================================
// AUTHENTICATED USER IDENTITY
// ==========================================

function getUserId(req: Request): number {
  if (!req.user) {
    throw new AppError("Authentication required", 401);
  }

  if (req.user.scope !== "user") {
    throw new AppError("This operation requires a user session", 403);
  }

  return req.user.userId;
}

// ==========================================
// CONVERSATION ERROR HANDLING
// ==========================================

function normalizeChatError(error: unknown): unknown {
  if (error instanceof AppError || error instanceof ZodError) {
    return error;
  }

  if (error instanceof Error) {
    switch (error.message) {
      case "Conversation not found":
        return new AppError(error.message, 404);

      case "Conversation is already processing a message":
      case "Conversation is currently processing":
        return new AppError(error.message, 409);

      case "Conversation limit reached":
        return new AppError(error.message, 429);

      case "Conversation capacity reached":
        return new AppError(error.message, 503);
    }
  }

  const classified = classifyAiError(error);

  logSafeAiError(error);

  return new AppError(classified.message, classified.statusCode);
}

// ==========================================
// STANDARD CHAT ENDPOINT
// ==========================================

export async function sendChatMessage(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = getUserId(req);

    const input = chatRequestSchema.parse(req.body);

    const mcpToken = generateToken(userId, "mcp");

    const result = await runGenieAgent({
      userId,

      message: input.message,

      conversationId: input.conversationId,

      mcpToken,
    });

    res.setHeader("Cache-Control", "no-store");

    res.status(200).json({
      success: true,

      message: "Genie response generated",

      data: result,
    });
  } catch (error) {
    next(normalizeChatError(error));
  }
}

// ==========================================
// STREAMING CHAT ENDPOINT
// ==========================================

export async function streamChatMessage(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const abortController = new AbortController();

  let heartbeat: ReturnType<typeof setInterval> | undefined;

  let disconnected = false;

  const handleDisconnect = () => {
    disconnected = true;

    abortController.abort();
  };

  try {
    const userId = getUserId(req);

    const input = chatRequestSchema.parse(req.body);

    const mcpToken = generateToken(userId, "mcp");

    // Configure Server-Sent Events.

    res.status(200);

    res.setHeader("Content-Type", "text/event-stream; charset=utf-8");

    res.setHeader("Cache-Control", "no-cache, no-store, no-transform");

    res.setHeader("Connection", "keep-alive");

    res.setHeader("X-Accel-Buffering", "no");

    res.once("close", handleDisconnect);

    res.flushHeaders();

    // Send initial connection event.

    res.write(": connected\n\n");

    // Keep the connection alive.

    heartbeat = setInterval(() => {
      if (!disconnected && !res.writableEnded && !res.destroyed) {
        res.write(": heartbeat\n\n");
      }
    }, 15000);

    // Forward agent events to the frontend.

    const emit = (event: GenieStreamEvent): void => {
      if (disconnected || res.writableEnded || res.destroyed) {
        return;
      }

      res.write(`event: ${event.type}\n`);

      res.write(`data: ${JSON.stringify(event)}\n\n`);
    };

    await streamGenieAgent(
      {
        userId,

        message: input.message,

        conversationId: input.conversationId,

        mcpToken,
      },
      emit,
      abortController.signal,
    );
  } catch (error) {
    if (!res.headersSent) {
      next(normalizeChatError(error));

      return;
    }

    if (!disconnected && !res.writableEnded && !res.destroyed) {
      const normalized = normalizeChatError(error);

      const message =
        normalized instanceof AppError
          ? normalized.message
          : "Genie could not complete your request.";

      res.write("event: error\n");

      res.write(
        `data: ${JSON.stringify({
          type: "error",
          message,
        })}\n\n`,
      );
    }
  } finally {
    if (heartbeat) {
      clearInterval(heartbeat);
    }

    res.removeListener("close", handleDisconnect);

    if (res.headersSent && !res.writableEnded && !res.destroyed) {
      res.end();
    }
  }
}

// ==========================================
// DELETE CONVERSATION
// ==========================================

export async function deleteConversation(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = getUserId(req);

    const { conversationId } = chatParamsSchema.parse(req.params);

    conversationService.delete(conversationId, userId);

    res.setHeader("Cache-Control", "no-store");

    res.status(200).json({
      success: true,

      message: "Conversation deleted successfully",
    });
  } catch (error) {
    next(normalizeChatError(error));
  }
}
