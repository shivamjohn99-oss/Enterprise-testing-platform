import { Router } from "express";
import { getAiLogs, postAiHealth } from "../controllers/ai.controller.js";

export const aiRouter: Router = Router();

aiRouter.post("/health", postAiHealth);
aiRouter.get("/logs", getAiLogs);
