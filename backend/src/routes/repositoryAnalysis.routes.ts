import { Router } from "express";
import {
  getLatest,
  getSnapshotById,
  postSnapshot,
} from "../controllers/repositoryAnalysis.controller.js";

export const repositoryAnalysisRouter: Router = Router();

repositoryAnalysisRouter.post("/snapshot", postSnapshot);
// Must be registered before "/snapshot/:id" — otherwise "latest" would be
// captured as an :id value and never reach this handler.
repositoryAnalysisRouter.get("/snapshot/latest", getLatest);
repositoryAnalysisRouter.get("/snapshot/:id", getSnapshotById);
