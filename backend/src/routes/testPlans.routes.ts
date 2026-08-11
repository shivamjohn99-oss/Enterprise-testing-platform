import { Router } from "express";
import {
  getTestPlan,
  getTestPlanExport,
  patchScenarioReview,
  postTestPlan,
} from "../controllers/testPlans.controller.js";

export const testPlansRouter: Router = Router();

testPlansRouter.post("/", postTestPlan);
testPlansRouter.get("/:id/export", getTestPlanExport);
testPlansRouter.patch("/:id/scenarios/:scenarioId", patchScenarioReview);
testPlansRouter.get("/:id", getTestPlan);
