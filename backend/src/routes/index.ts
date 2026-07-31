import { Router } from "express";
import { healthRouter } from "./health.routes.js";
import { testConfigRouter } from "./testConfig.routes.js";
import { testRunsRouter } from "./testRuns.routes.js";

export const apiRouter: Router = Router();

apiRouter.use("/health", healthRouter);
apiRouter.use("/test-config", testConfigRouter);
apiRouter.use("/test-runs", testRunsRouter);
