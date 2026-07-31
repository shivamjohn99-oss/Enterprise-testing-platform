import { Router } from "express";
import { postTestRun, streamTestRun } from "../controllers/testRuns.controller.js";

export const testRunsRouter: Router = Router();

testRunsRouter.post("/", postTestRun);
testRunsRouter.get("/:id/stream", streamTestRun);
