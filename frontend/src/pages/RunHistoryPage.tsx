import { useState } from "react";
import axios from "axios";
import { useTestConfig } from "../hooks/useTestConfig";
import { useTestRunHistory } from "../hooks/useTestRunHistory";
import { useTestRunDetail } from "../hooks/useTestRunDetail";
import { useTestRunResults } from "../hooks/useTestRunResults";
import { useModuleStats } from "../hooks/useModuleStats";
import { useBugAnalyses } from "../hooks/useBugAnalyses";
import { RunResultsPanel } from "../components/RunResultsPanel";
import { BugAnalysisPanel } from "../components/BugAnalysisPanel";
import { analyzeTestRun } from "../services/testRuns";

function formatDuration(startedAt: string, finishedAt?: string): string {
  if (!finishedAt) return "—";
  const ms = new Date(finishedAt).getTime() - new Date(startedAt).getTime();
  return `${(ms / 1000).toFixed(1)}s`;
}

export function RunHistoryPage() {
  const config = useTestConfig();
  const moduleStats = useModuleStats();
  const { state: historyState, refetch } = useTestRunHistory();
  const [selectedRunId, setSelectedRunId] = useState<string | null>(null);
  const detailState = useTestRunDetail(selectedRunId);
  const resultsState = useTestRunResults(selectedRunId);

  const [trackedRunId, setTrackedRunId] = useState<string | null>(null);
  const [showBugReport, setShowBugReport] = useState(false);
  const [bugRefreshKey, setBugRefreshKey] = useState(0);
  const [analyzing, setAnalyzing] = useState(false);
  const [analyzeError, setAnalyzeError] = useState<string | null>(null);
  const bugAnalysesState = useBugAnalyses(selectedRunId, bugRefreshKey);

  if (selectedRunId !== trackedRunId) {
    setTrackedRunId(selectedRunId);
    setShowBugReport(false);
    setAnalyzing(false);
    setAnalyzeError(null);
  }

  async function handleGenerateBugReport() {
    if (!selectedRunId) return;
    setAnalyzing(true);
    setAnalyzeError(null);
    try {
      await analyzeTestRun(selectedRunId);
      setBugRefreshKey((k) => k + 1);
      setShowBugReport(true);
    } catch (err) {
      const message =
        axios.isAxiosError(err) && typeof err.response?.data?.error === "string"
          ? err.response.data.error
          : "Failed to generate bug report.";
      setAnalyzeError(message);
    } finally {
      setAnalyzing(false);
    }
  }

  const moduleNames: Record<string, string> =
    config.status === "success"
      ? Object.fromEntries(
          config.data.products.flatMap((product) =>
            product.modules.map((mod) => [mod.id, mod.name]),
          ),
        )
      : {};

  const selectedModuleStats =
    moduleStats.status === "success" && detailState?.status === "success"
      ? moduleStats.data.modules.find((m) => m.id === detailState.data.request.moduleId)
      : undefined;

  return (
    <div className="run-history-page">
      <div className="page-intro">
        <div className="run-history-header">
          <h1>Run History</h1>
          <button type="button" onClick={refetch}>
            Refresh
          </button>
        </div>
        <p>Every execution, its configuration, and its results — searchable and auditable.</p>
      </div>

      {historyState.status === "loading" && <p>Loading run history...</p>}
      {historyState.status === "error" && (
        <p className="health-panel__error">Unable to load run history: {historyState.error}</p>
      )}

      {historyState.status === "success" && (
        <>
          {historyState.data.items.length === 0 ? (
            <p>No test runs yet.</p>
          ) : (
            <div className="run-history-table-wrapper">
              <table className="run-history-table">
                <thead>
                  <tr>
                    <th>Execution ID</th>
                    <th>Date</th>
                    <th>Time</th>
                    <th>User</th>
                    <th>Module</th>
                    <th>Suite</th>
                    <th>Browser</th>
                    <th>Mode</th>
                    <th>Workers</th>
                    <th>Retries</th>
                    <th>Total</th>
                    <th>Passed</th>
                    <th>Failed</th>
                    <th>Skipped</th>
                    <th>Duration</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {historyState.data.items.map((run) => {
                    const started = new Date(run.startedAt);
                    return (
                      <tr
                        key={run.id}
                        className={run.id === selectedRunId ? "selected" : ""}
                        onClick={() => setSelectedRunId(run.id)}
                      >
                        <td>
                          <code>{run.id.slice(0, 8)}</code>
                        </td>
                        <td>{started.toLocaleDateString()}</td>
                        <td>{started.toLocaleTimeString()}</td>
                        <td>{run.triggeredBy ?? "—"}</td>
                        <td>{moduleNames[run.request.moduleId] ?? run.request.moduleId}</td>
                        <td>{run.request.testTypes.join(", ")}</td>
                        <td>{run.request.browser}</td>
                        <td>{run.request.executionMode}</td>
                        <td>{run.request.workers}</td>
                        <td>{run.request.retries}</td>
                        <td>{run.totalTests ?? "—"}</td>
                        <td>{run.passedCount ?? "—"}</td>
                        <td>{run.failedCount ?? "—"}</td>
                        <td>{run.skippedCount ?? "—"}</td>
                        <td>{formatDuration(run.startedAt, run.finishedAt)}</td>
                        <td>
                          <span className={`run-status run-status--${run.status}`}>{run.status}</span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
          <p className="test-run-note">
            Showing {historyState.data.items.length} of {historyState.data.total} runs.
          </p>
        </>
      )}

      {selectedRunId && detailState && (
        <div className="test-run-panel">
          <h2>Run Detail</h2>
          {detailState.status === "loading" && <p>Loading run...</p>}
          {detailState.status === "error" && (
            <p className="health-panel__error">Unable to load run: {detailState.error}</p>
          )}
          {detailState.status === "success" && (
            <>
              {detailState.data.status !== "running" && detailState.data.status !== "queued" && (
                <div className="report-links">
                  {detailState.data.allureReportPath ? (
                    <a href={detailState.data.allureReportPath} target="_blank" rel="noreferrer">
                      View Allure Report
                    </a>
                  ) : (
                    <span className="module-card__action-disabled">View Allure Report</span>
                  )}
                  {detailState.data.excelReportPath ? (
                    <a href={`/api/test-runs/${detailState.data.id}/report/excel`}>
                      Download Excel Report
                    </a>
                  ) : (
                    <span className="module-card__action-disabled">Download Excel Report</span>
                  )}
                  {!detailState.data.failedCount ? (
                    <span className="module-card__action-disabled">Bug Report</span>
                  ) : bugAnalysesState?.status === "success" && bugAnalysesState.data.length > 0 ? (
                    <button type="button" className="report-links__button" onClick={() => setShowBugReport((s) => !s)}>
                      {showBugReport ? "Hide" : "View"} Bug Report ({bugAnalysesState.data.length})
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="report-links__button"
                      onClick={handleGenerateBugReport}
                      disabled={analyzing}
                    >
                      {analyzing ? "Analyzing..." : "Generate Bug Report"}
                    </button>
                  )}
                </div>
              )}

              {analyzeError && <p className="health-panel__error">{analyzeError}</p>}

              {showBugReport && bugAnalysesState?.status === "success" && (
                <BugAnalysisPanel analyses={bugAnalysesState.data} />
              )}

              {resultsState?.status === "success" && (
                <RunResultsPanel
                  run={detailState.data}
                  results={resultsState.data}
                  moduleStats={selectedModuleStats}
                />
              )}

              <details className="run-history-log-details">
                <summary>Raw execution log</summary>
                <pre className="test-run-log">{detailState.data.log.join("\n")}</pre>
              </details>
            </>
          )}
        </div>
      )}
    </div>
  );
}
