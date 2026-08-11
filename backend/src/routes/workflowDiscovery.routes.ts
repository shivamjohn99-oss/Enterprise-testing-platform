import { Router } from "express";
import {
  getDiscoveryComparison,
  getDiscoveryRunById,
  postDiscoveryRun,
} from "../controllers/workflowDiscovery.controller.js";

export const workflowDiscoveryRouter: Router = Router();

workflowDiscoveryRouter.post("/run", postDiscoveryRun);
workflowDiscoveryRouter.get("/run/:id", getDiscoveryRunById);
workflowDiscoveryRouter.get("/compare/:id", getDiscoveryComparison);
