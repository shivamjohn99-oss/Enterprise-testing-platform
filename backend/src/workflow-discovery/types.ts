import type { PageCapture } from "../healing/domExplorer.js";

export interface WorkflowStep {
  label: string;
  capture: PageCapture;
}

export interface WorkflowMap {
  id: string;
  module: string;
  entryPoint: string;
  steps: WorkflowStep[];
  capturedAt: string;
}

export type WorkflowRunStatus = "running" | "completed" | "failed";

export interface WorkflowDiscoveryRun {
  id: string;
  module: string;
  entryPoint: string;
  status: WorkflowRunStatus;
  capturedMap: WorkflowMap | null;
  aiNarrative: string | null;
  startedAt: string;
  finishedAt: string | null;
  errorMessage: string | null;
}

export interface WorkflowComparisonEntry {
  documentedTitle: string;
  matched: boolean;
  matchedStepLabel: string | null;
}

export interface WorkflowComparison {
  runId: string;
  agreements: WorkflowComparisonEntry[];
  discrepanciesDocumentedOnly: WorkflowComparisonEntry[];
  observedOnlySteps: string[];
}
