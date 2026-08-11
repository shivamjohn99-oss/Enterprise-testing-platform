import { Router } from "express";
import {
  downloadAllureReport,
  downloadExcelReport,
  getTestRun,
  getTestRunResults,
  listTestRuns,
  postStopTestRun,
  postTestRun,
  streamTestRun,
} from "../controllers/testRuns.controller.js";
import { getRunAnalyses, postAnalyzeRun } from "../controllers/bugAnalysis.controller.js";
import { postHeal } from "../controllers/healing.controller.js";

export const testRunsRouter: Router = Router();

testRunsRouter.post("/", postTestRun);
testRunsRouter.post("/:id/stop", postStopTestRun);
testRunsRouter.get("/", listTestRuns);
testRunsRouter.get("/:id/stream", streamTestRun);
testRunsRouter.get("/:id/report/allure", downloadAllureReport);
testRunsRouter.get("/:id/report/excel", downloadExcelReport);
testRunsRouter.get("/:id/results", getTestRunResults);
testRunsRouter.post("/:id/analyze", postAnalyzeRun);
testRunsRouter.get("/:id/analysis", getRunAnalyses);
testRunsRouter.post("/:id/heal/:testCaseId", postHeal);
testRunsRouter.get("/:id", getTestRun);
