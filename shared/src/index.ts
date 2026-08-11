export interface HealthStatus {
  status: "ok" | "error";
  service: string;
  timestamp: string;
}

export interface ModuleOption {
  id: string;
  name: string;
}

export interface ProductOption {
  id: string;
  name: string;
  modules: ModuleOption[];
}

export interface TestConfig {
  products: ProductOption[];
  testTypes: string[];
  /** "Allure" | "Excel" — the report types a user may request after a run. */
  reportTypes: string[];
  browsers: string[];
  environments: string[];
  /** "Headed" | "Headless". */
  executionModes: string[];
  /** "1" | "2" | "4" | "6" | "8" | "Auto". */
  workerOptions: string[];
  retryOptions: number[];
}

export interface TestRunRequest {
  productId: string;
  moduleId: string;
  testTypes: string[];
  /** "Allure" | "Excel", multi-select — mirrors testTypes' shape. */
  reportTypes: string[];
  browser: string;
  environment: string;
  /** "Headed" | "Headless". */
  executionMode: string;
  /** "1" | "2" | "4" | "6" | "8" | "Auto" — kept as a string since "Auto" isn't a number. */
  workers: string;
  retries: number;
}

export type TestRunStatus = "queued" | "running" | "passed" | "failed" | "error" | "cancelled";

export interface TestRun {
  id: string;
  request: TestRunRequest;
  status: TestRunStatus;
  startedAt: string;
  finishedAt?: string;
  exitCode?: number;
  moduleId?: string;
  totalTests?: number;
  passedCount?: number;
  failedCount?: number;
  skippedCount?: number;
  allureReportPath?: string;
  excelReportPath?: string;
  /** OS username of whoever triggered the run — see agents/playwrightRunner.service.ts (no login system exists; this is the honest, discoverable stand-in for "User"). */
  triggeredBy?: string;
}

export interface TestRunDetail extends TestRun {
  log: string[];
}

export interface TestRunListResponse {
  items: TestRun[];
  total: number;
}

export interface TestRunResult {
  id: string;
  runId: string;
  testCaseId: string | null;
  title: string;
  status: "passed" | "failed" | "skipped" | "timedOut" | "interrupted";
  durationMs: number;
  /** When Playwright itself started this specific test — distinct from the run's overall startedAt. */
  startedAt?: string;
  errorMessage?: string;
  stackTrace?: string;
  screenshotPath?: string;
  /** Only captured for failed/timedOut/interrupted results, read from the same allure-results attachments utils/labTest.js already produces in LIMSTESTING — never generated for passing tests, to keep storage bounded. */
  consoleLogs?: string;
  networkLogs?: string;
}

/**
 * A TestRunResult joined, at read time, with data that already lives
 * elsewhere (the module's Enterprise Test Catalogue, the parent run's own
 * request) — never stored a second time in test_run_results, per "do not
 * duplicate existing data." This is what GET /api/test-runs/:id/results
 * returns.
 */
export interface EnrichedTestRunResult extends TestRunResult {
  module: string | null;
  workflow: string | null;
  smoke: boolean;
  regression: boolean;
  browser: string;
  environment: string;
  allureReportPath?: string;
}

export type BugSeverity = "critical" | "high" | "medium" | "low" | "unknown";

/**
 * One AI (or known-defect-match) analysis of a single failed test within a run —
 * produced by POST /api/test-runs/:id/analyze, read back via GET .../analysis.
 * See backend/src/bug-analysis/bugAnalysisAgent.ts for how each field is derived.
 */
export interface BugAnalysis {
  id: string;
  testRunId: string;
  testCaseId: string | null;
  probableRootCause: string;
  severity: BugSeverity;
  /** Set when this failure matches an already-documented defect (e.g. a BUG-LAB-### entry) instead of being newly analyzed. */
  matchesKnownDefectId: string | null;
  /** 0-1. */
  confidence: number;
  evidenceUsed: string[];
  recommendation: string;
  createdAt: string;
}

/** The Enterprise Testing Portal Dashboard's per-module card shape — see docs/implementation-progress/. */
export interface ModuleStats {
  id: string;
  name: string;
  /** Count of distinct discovered workflow/page entry points (not the higher-level pipeline-workflow names). */
  totalWorkflows: number;
  functionalTests: number;
  smokeTests: number;
  regressionTests: number;
  /** Cases tagged both Smoke AND Regression — needed to compute an accurate "Selected Total" when a user checks more than one suite (naively summing smokeTests + regressionTests double-counts these). */
  bothCount: number;
  automationReady: number;
  /** null when the module has no structured Enterprise Test Catalogue to measure coverage against. */
  coveragePct: number | null;
  lastExecution?: {
    runId: string;
    status: TestRunStatus;
    startedAt: string;
    finishedAt?: string;
  };
  passFailSummary?: {
    total: number;
    passed: number;
    failed: number;
  };
  allureReportPath?: string;
  excelReportPath?: string;
}

/** Cross-module figures for the Dashboard's global stat cards. */
export interface OverallExecutionSummary {
  lastExecution?: {
    runId: string;
    moduleId: string;
    status: TestRunStatus;
    startedAt: string;
  };
  latestPassRatePct: number | null;
  latestFailRatePct: number | null;
  averageExecutionTimeMs: number | null;
  totalExecutions: number;
  /** Average coveragePct across modules that have a structured catalogue — null if none do yet. */
  automationCoveragePct: number | null;
}

export interface ModuleStatsResponse {
  modules: ModuleStats[];
  overall: OverallExecutionSummary;
}

/* ------------------------------------------------------------------ */
/* Mode 2 — Autonomous Testing                                         */
/* See docs/implementation-plan/autonomous-testing-mode.md. Additive   */
/* only — nothing above this line is touched by Mode 2.                */
/* ------------------------------------------------------------------ */

export interface AutonomousRunRequest {
  url: string;
  instruction: string;
  environment: string;
  browser: string;
}

/**
 * "blocked_no_ai_key" is distinct from "error" on purpose — the UI must be
 * able to tell "AI isn't configured yet" apart from "something actually
 * went wrong," per the plan doc's requirement to clearly surface the former.
 */
export type AutonomousRunStatus = "queued" | "running" | "completed" | "error" | "blocked_no_ai_key";

/**
 * The fixed stage vocabulary from the plan doc's "Autonomous UI States"
 * section. Not every run emits every stage — only stages that actually
 * occur are recorded (e.g. "exploring"/"generating" are skipped entirely
 * when existing catalogue coverage is found).
 */
export type AutonomousStageId =
  | "request_received"
  | "identifying_application"
  | "checking_catalogue"
  | "planning"
  | "exploring"
  | "generating"
  | "validating"
  | "executing"
  | "analyzing_failures"
  | "healing"
  | "reporting";

export type AutonomousStageStatus = "started" | "completed" | "skipped" | "blocked" | "error";

export interface AutonomousStageEvent {
  stage: AutonomousStageId;
  status: AutonomousStageStatus;
  message: string;
  timestamp: string;
}

export interface AutonomousCatalogueMatch {
  found: boolean;
  moduleId: string | null;
  matchedTestCaseIds: string[];
}

export type GeneratedCandidateReviewStatus = "pending" | "approved" | "rejected";

/** Summary shape embedded on the run; the full candidate (with code) lives at GET /api/autonomous/runs/:id/candidates. */
export interface AutonomousGeneratedCandidate {
  id: string;
  title: string;
  reviewStatus: GeneratedCandidateReviewStatus;
}

/** A generated candidate test with its full proposed code — never written to disk or executed until explicitly approved. */
export interface GeneratedTestCandidate {
  id: string;
  autonomousRunId: string;
  title: string;
  module: string | null;
  candidateCode: string;
  targetFileHint: string | null;
  groundedIn: string[];
  reviewStatus: GeneratedCandidateReviewStatus;
  reviewerNotes: string | null;
  createdAt: string;
}

export interface AutonomousRun {
  id: string;
  request: AutonomousRunRequest;
  status: AutonomousRunStatus;
  stages: AutonomousStageEvent[];
  /** Whether ANTHROPIC_API_KEY was configured when this run started. */
  aiAvailable: boolean;
  moduleId: string | null;
  catalogueMatch: AutonomousCatalogueMatch | null;
  /** Set when the "planning" stage ran — see GET /api/test-plans/:id for the full plan (existing Mode 1 endpoint, reused). */
  testPlanId: string | null;
  generatedCandidates: AutonomousGeneratedCandidate[];
  /** Set when the "executing" stage ran — see GET /api/test-runs/:id for the full execution detail (existing Mode 1 endpoint, reused). */
  executionRunId: string | null;
  /** See GET /api/test-runs/:executionRunId/analysis (existing Mode 1 endpoint, reused). */
  bugAnalysisIds: string[];
  /** See GET /api/healing-reports/:id (existing Mode 1 endpoint, reused). */
  healingReportIds: string[];
  startedAt: string;
  finishedAt?: string;
  errorMessage?: string;
}

export interface AutonomousRunListResponse {
  items: AutonomousRun[];
  total: number;
}
