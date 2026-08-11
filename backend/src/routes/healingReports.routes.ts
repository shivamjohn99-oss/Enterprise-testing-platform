import { Router } from "express";
import {
  getHealingReport,
  listHealingReports,
  postApply,
  postApprove,
  postReject,
} from "../controllers/healing.controller.js";

export const healingReportsRouter: Router = Router();

healingReportsRouter.get("/", listHealingReports);
healingReportsRouter.post("/:id/approve", postApprove);
healingReportsRouter.post("/:id/reject", postReject);
healingReportsRouter.post("/:id/apply", postApply);
healingReportsRouter.get("/:id", getHealingReport);
