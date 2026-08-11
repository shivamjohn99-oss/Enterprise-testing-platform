import { Router } from "express";
import { listModuleStats } from "../controllers/modules.controller.js";

export const modulesRouter: Router = Router();

modulesRouter.get("/", listModuleStats);
