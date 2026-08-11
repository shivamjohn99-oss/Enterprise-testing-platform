import { Router } from "express";
import {
  getAutonomousRunById,
  getAutonomousRunCandidates,
  listAutonomousRunsHandler,
  patchCandidateReview,
  postAutonomousRun,
  streamAutonomousRun,
} from "../controllers/autonomous.controller.js";

export const autonomousRouter: Router = Router();

autonomousRouter.post("/runs", postAutonomousRun);
autonomousRouter.get("/runs", listAutonomousRunsHandler);
autonomousRouter.get("/runs/:id/stream", streamAutonomousRun);
autonomousRouter.get("/runs/:id/candidates", getAutonomousRunCandidates);
autonomousRouter.patch("/candidates/:candidateId", patchCandidateReview);
autonomousRouter.get("/runs/:id", getAutonomousRunById);
