import { useState } from "react";
import type { AutonomousRun, GeneratedTestCandidate } from "@enterprise-testing-portal/shared";
import { useTestRunDetail } from "../hooks/useTestRunDetail";
import { useTestRunResults } from "../hooks/useTestRunResults";
import { useBugAnalyses } from "../hooks/useBugAnalyses";
import { useGeneratedCandidates } from "../hooks/useGeneratedCandidates";
import { RunResultsPanel } from "./RunResultsPanel";
import { BugAnalysisPanel } from "./BugAnalysisPanel";
import { reviewCandidate } from "../services/autonomous";

function CandidateRow({
  candidate,
  onReview,
}: {
  candidate: GeneratedTestCandidate;
  onReview: (id: string, status: "approved" | "rejected") => void;
}) {
  const [expanded, setExpanded] = useState(false);

  return (
    <div className="bug-analysis-row">
      <button type="button" className="bug-analysis-row__header" onClick={() => setExpanded((e) => !e)}>
        <span className="bug-analysis-row__toggle">{expanded ? "▾" : "▸"}</span>
        <span className="failed-test__title">{candidate.title}</span>
        <span className="bug-analysis-row__known">{candidate.reviewStatus}</span>
      </button>
      {expanded && (
        <div className="bug-analysis-row__details" style={{ display: "block", padding: "0 14px 14px" }}>
          {candidate.groundedIn.length > 0 && (
            <p className="text-muted">Grounded in: {candidate.groundedIn.join(", ")}</p>
          )}
          <pre className="test-run-log">{candidate.candidateCode}</pre>
          {candidate.reviewStatus === "pending" && (
            <div className="module-card__actions">
              <button type="button" className="report-links__button" onClick={() => onReview(candidate.id, "approved")}>
                Approve
              </button>
              <button type="button" className="report-links__button" onClick={() => onReview(candidate.id, "rejected")}>
                Reject
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/** The execution branch's result view — fetched entirely through Mode 1's own existing hooks/components, nothing duplicated. */
function ExecutionResults({ executionRunId }: { executionRunId: string }) {
  const detailState = useTestRunDetail(executionRunId);
  const resultsState = useTestRunResults(executionRunId);
  const bugAnalysesState = useBugAnalyses(executionRunId);

  if (detailState?.status === "loading" || !detailState) return <p>Loading execution details...</p>;
  if (detailState.status === "error") {
    return <p className="health-panel__error">Unable to load execution details: {detailState.error}</p>;
  }

  return (
    <>
      {resultsState?.status === "success" && (
        <RunResultsPanel run={detailState.data} results={resultsState.data} />
      )}
      {bugAnalysesState?.status === "success" && bugAnalysesState.data.length > 0 && (
        <BugAnalysisPanel analyses={bugAnalysesState.data} />
      )}
    </>
  );
}

/** The discovery branch's result view — generated candidates, reviewable inline. */
function GeneratedCandidates({ autonomousRunId }: { autonomousRunId: string }) {
  const [refreshKey, setRefreshKey] = useState(0);
  const candidatesState = useGeneratedCandidates(autonomousRunId, refreshKey);

  async function handleReview(id: string, status: "approved" | "rejected") {
    await reviewCandidate(id, status);
    setRefreshKey((k) => k + 1);
  }

  if (!candidatesState || candidatesState.status === "loading") return <p>Loading candidates...</p>;
  if (candidatesState.status === "error") {
    return <p className="health-panel__error">Unable to load generated candidates: {candidatesState.error}</p>;
  }
  if (candidatesState.data.length === 0) return null;

  return (
    <div className="bug-analysis-panel">
      <h3>Generated Test Candidates ({candidatesState.data.length})</h3>
      <p className="test-run-note">
        Never executed automatically — review each candidate and approve or reject it. Approving does not modify
        the real test suite in this phase; it only records your decision.
      </p>
      <div className="bug-analysis-list">
        {candidatesState.data.map((candidate) => (
          <CandidateRow key={candidate.id} candidate={candidate} onReview={handleReview} />
        ))}
      </div>
    </div>
  );
}

export function AutonomousResultPanel({ run }: { run: AutonomousRun }) {
  return (
    <div className="run-results-panel">
      <h3>Result</h3>
      <dl className="execution-summary">
        <div>
          <dt>Execution ID</dt>
          <dd><code>{run.id.slice(0, 8)}</code></dd>
        </div>
        <div>
          <dt>URL</dt>
          <dd>{run.request.url}</dd>
        </div>
        <div>
          <dt>Module</dt>
          <dd>{run.moduleId ?? "Not identified"}</dd>
        </div>
        <div>
          <dt>Tests Discovered</dt>
          <dd>{run.catalogueMatch?.matchedTestCaseIds.length ?? 0}</dd>
        </div>
        <div>
          <dt>New Tests Generated</dt>
          <dd>{run.generatedCandidates.length}</dd>
        </div>
        <div>
          <dt>Healing Attempts</dt>
          <dd>{run.healingReportIds.length}</dd>
        </div>
        <div>
          <dt>Potential Bugs</dt>
          <dd>{run.bugAnalysisIds.length}</dd>
        </div>
        <div>
          <dt>Final Status</dt>
          <dd>
            <span className={`run-status run-status--${run.status === "completed" ? "passed" : run.status === "blocked_no_ai_key" ? "cancelled" : "error"}`}>
              {run.status.replace(/_/g, " ")}
            </span>
          </dd>
        </div>
      </dl>

      {run.status === "blocked_no_ai_key" && (
        <p className="health-panel__error">
          AI is not configured (ANTHROPIC_API_KEY is unset on the backend) — planning and test generation could not
          run. Existing-automation execution still works without it.
        </p>
      )}

      {run.executionRunId && <ExecutionResults executionRunId={run.executionRunId} />}
      {run.testPlanId && <GeneratedCandidates autonomousRunId={run.id} />}
    </div>
  );
}
