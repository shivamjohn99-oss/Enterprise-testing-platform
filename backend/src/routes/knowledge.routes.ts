import { Router } from "express";
import { getKnowledgeEntry, listKnowledge, postIngest } from "../controllers/knowledge.controller.js";

export const knowledgeRouter: Router = Router();

knowledgeRouter.post("/ingest", postIngest);
knowledgeRouter.get("/", listKnowledge);
knowledgeRouter.get("/:id", getKnowledgeEntry);
