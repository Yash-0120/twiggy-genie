import { Router } from "express";

import { generateEvalToken } from "../controllers/eval.controller.js";

const router = Router();

// Generate a fresh evaluation user token
router.post("/token", generateEvalToken);

export default router;
