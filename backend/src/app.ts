import { join } from "node:path";
import express, { type Express } from "express";
import cors from "cors";
import helmet from "helmet";
import { config } from "./config/env.js";
import { requestLogger } from "./middleware/requestLogger.js";
import { errorHandler } from "./middleware/errorHandler.js";
import { apiRouter } from "./routes/index.js";

export function createApp(): Express {
  const app = express();

  app.use(helmet());
  app.use(cors({ origin: config.corsOrigin }));
  app.use(express.json());
  app.use(requestLogger);

  // Serves each run's static Allure HTML report (generated into
  // <LIMSTESTING>/allure-report/<runId>/ by
  // services/reporting/allureService.ts) at /reports/allure/<runId>/... —
  // testRuns.controller.ts::downloadAllureReport redirects here rather than
  // streaming the report itself.
  if (config.limsTestingProjectPath) {
    app.use("/reports/allure", express.static(join(config.limsTestingProjectPath, "allure-report")));
  }

  app.use("/api", apiRouter);

  app.use(errorHandler);

  return app;
}
