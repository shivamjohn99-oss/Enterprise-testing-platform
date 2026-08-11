# workflow-discovery/

The DOM Explorer Agent's discovery role (Step 7): maps real user workflows in the live UAT LIMS app, grounding what Step 8 plans and what Step 9 reuses for locator re-discovery.

`workflowWalker.ts` drives a live, authenticated browser session (via `healing/domExplorer.ts`) through a hardcoded, non-destructive step sequence per module — currently only `patient-registration`, the only module with existing documented workflow (`LIMSTESTING/knowledge/workflow/PatientJourney.md`) to validate against. The walk stops short of ever selecting a RateType option, since doing so currently crashes the app (`BUG-PREG-008`) — it opens and observes that dropdown instead, mirroring the page object's own `getRateTypeOptions()` pattern.

`workflowSummarizer.ts` optionally turns the raw captured `WorkflowMap` into prose via `ai/agentManager.dispatch("workflow-summary", ...)` — this is the only AI-dependent part; a failure here (e.g. no API key) returns `null` and never fails the underlying discovery run, since the capture/walk itself is fully deterministic.

`discoveryRunner.ts` orchestrates both, persists to `workflow_discovery_runs`, pushes the discovered map into `knowledge_entries` (`category="workflow"`, `sourceType="discovered"` — distinct from the `"markdown"` entries ingested directly from `PatientJourney.md`), and implements a lightweight keyword-overlap comparison between what was discovered and what's already documented.

API: `POST /api/workflow-discovery/run`, `GET /api/workflow-discovery/run/:id`, `GET /api/workflow-discovery/compare/:id`.
