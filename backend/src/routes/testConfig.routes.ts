import { Router } from "express";
import { getTestConfigHandler } from "../controllers/testConfig.controller.js";

export const testConfigRouter: Router = Router();

testConfigRouter.get("/", getTestConfigHandler);
