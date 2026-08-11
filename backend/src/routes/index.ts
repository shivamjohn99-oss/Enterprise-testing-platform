import { Router } from "express";
import { healthRouter } from "./health.routes.js";
import { testConfigRouter } from "./testConfig.routes.js";
import { testRunsRouter } from "./testRuns.routes.js";
import { repositoryAnalysisRouter } from "./repositoryAnalysis.routes.js";
import { knowledgeRouter } from "./knowledge.routes.js";
import { aiRouter } from "./ai.routes.js";
import { workflowDiscoveryRouter } from "./workflowDiscovery.routes.js";
import { testPlansRouter } from "./testPlans.routes.js";
import { healingReportsRouter } from "./healingReports.routes.js";
import { modulesRouter } from "./modules.routes.js";
import { autonomousRouter } from "./autonomous.routes.js";

export const apiRouter: Router = Router();

apiRouter.use("/health", healthRouter);
apiRouter.use("/modules", modulesRouter);
apiRouter.use("/test-config", testConfigRouter);
apiRouter.use("/test-runs", testRunsRouter);
apiRouter.use("/repository-analysis", repositoryAnalysisRouter);
apiRouter.use("/knowledge", knowledgeRouter);
apiRouter.use("/ai", aiRouter);
apiRouter.use("/workflow-discovery", workflowDiscoveryRouter);
apiRouter.use("/test-plans", testPlansRouter);
apiRouter.use("/healing-reports", healingReportsRouter);
// Mode 2 — Autonomous Testing (docs/implementation-plan/autonomous-testing-mode.md).
apiRouter.use("/autonomous", autonomousRouter);
