import { Router } from "express";

import {
  authenticate,
  requireUserScope,
} from "../middleware/auth.middleware.js";

import {
  sendChatMessage,
  streamChatMessage,
  deleteConversation,
} from "../controllers/chat.controller.js";

import { placeConfirmedChatOrder } from "../controllers/chat-order.controller.js";

import { cancelChatOrder } from "../controllers/chat-cancel.controller.js";

const router = Router();

// Require authenticated user sessions.

router.use(authenticate, requireUserScope);

// Standard AI conversation.

router.post("/", sendChatMessage);

// Streaming AI conversation.

router.post("/stream", streamChatMessage);

// Trusted placement of an approved order.

router.post("/place-order", placeConfirmedChatOrder);

// Trusted order cancellation.

router.post("/cancel-order", cancelChatOrder);

// Delete an existing conversation.

router.delete("/:conversationId", deleteConversation);

export default router;
