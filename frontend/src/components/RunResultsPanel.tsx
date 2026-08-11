import { useState } from "react";
import type { EnrichedTestRunResult, ModuleStats, TestRun } from "@enterprise-testing-portal/shared";
import { computeSelectedTestCount, computePercentage } from "../utils/testSelection";
import { formatTimestamp } from "../utils/formatTimestamp";

const FAILURE_STATUSES = new Set(["failed", "timedOut", "interrupted"]);

function formatDuration(ms: number): string {
  return `${(ms / 1000).toFixed(1)}s`;
}

function FailedTestRow({ result }: { result: EnrichedTestRunResult }) {
  const [expanded, setExpanded] = useState(false);

  return (
    <div className="failed-test">
      <button type="button" className="failed-test__header" onClick={() => setExpanded((e) => !e)}>
        <span className="failed-test__toggle">{expanded ? "▾" : "▸"}</span>
        <span className="failed-test__id">{result.testCaseId ?? "—"}</span>
        <span className="failed-test__title">{result.title}</span>
        <span className={`run-status run-status--failed`}>{result.status}</span>
      </button>
      {expanded && (
        <dl className="failed-test__details">
          <div>
            <dt>Test Case ID</dt>
            <dd>{result.testCaseId ?? "—"}</dd>
          </div>
          <div>
            <dt>Test Name</dt>
            <dd>{result.title}</dd>
          </div>
          <div>
            <dt>Module</dt>
            <dd>{result.module ?? "—"}</dd>
          </div>
          <div>
            <dt>Workflow</dt>
            <dd>{result.workflow ?? "—"}</dd>
          </div>
          <div>
            <dt>Failure Reason</dt>
            <dd>{result.errorMessage?.split(/\r?\n/, 1)[0] ?? "—"}</dd>
          </div>
          <div className="failed-test__details-wide">
            <dt>Error Message</dt>
            <dd>
              <pre>{result.errorMessage ?? "—"}</pre>
            </dd>
          </div>
          {result.stackTrace && (
            <div className="failed-test__details-wide">
              <dt>Stack Trace</dt>
              <dd>
                <pre>{result.stackTrace}</pre>
              </dd>
            </div>
          )}
          <div>
            <dt>Screenshot</dt>
            <dd>
              {result.screenshotPath ? (
                <span className="text-muted">{result.screenshotPath}</span>
              ) : (
                <span className="text-muted">Not captured</span>
              )}
            </dd>
          </div>
          <div>
            <dt>Allure Link</dt>
            <dd>
              {result.allureReportPath ? (
                <a href={result.allureReportPath} target="_blank" rel="noreferrer">
                  Open Allure Report
                </a>
              ) : (
                <span className="text-muted">Not available</span>
              )}
            </dd>
          </div>
          {result.consoleLogs && (
            <div className="failed-test__details-wide">
              <dt>Console Logs</dt>
              <dd>
                <pre>{result.consoleLogs}</pre>
              </dd>
            </div>
          )}
          {result.networkLogs && (
            <div className="failed-test__details-wide">
              <dt>Network Logs</dt>
              <dd>
                <pre>{result.networkLogs}</pre>
              </dd>
            </div>
          )}
        </dl>
      )}
    </div>
  );
}

export function RunResultsPanel({
  run,
  results,
  moduleStats,
}: {
  run: TestRun;
  results: EnrichedTestRunResult[];
  moduleStats?: ModuleStats;
}) {
  const executed = run.totalTests ?? results.length;
  const passed = run.passedCount ?? 0;
  const failed = run.failedCount ?? 0;
  const skipped = run.skippedCount ?? 0;
  const expectedTotal = moduleStats
    ? computeSelectedTestCount(moduleStats, run.request.testTypes)
    : executed;
  const notExecuted = Math.max(expectedTotal - executed, 0);
  const executionTimeMs =
    run.finishedAt && run.startedAt
      ? new Date(run.finishedAt).getTime() - new Date(run.startedAt).getTime()
      : null;

  const failedResults = results.filter((r) => FAILURE_STATUSES.has(r.status));

  return (
    <div className="run-results-panel">
      <section>
        <h3>Execution Summary</h3>
        <dl className="execution-summary">
          <div>
            <dt>Total Test Cases</dt>
            <dd>{expectedTotal}</dd>
          </div>
          <div>
            <dt>Executed</dt>
            <dd>{executed}</dd>
          </div>
          <div>
            <dt>Passed</dt>
            <dd className="pass-fail__passed">{passed}</dd>
          </div>
          <div>
            <dt>Failed</dt>
            <dd className="pass-fail__failed">{failed}</dd>
          </div>
          <div>
            <dt>Skipped</dt>
            <dd>{skipped}</dd>
          </div>
          <div>
            <dt>Not Executed</dt>
            <dd>{notExecuted}</dd>
          </div>
          <div>
            <dt>Pass Percentage</dt>
            <dd>{computePercentage(passed, executed) ?? "—"}%</dd>
          </div>
          <div>
            <dt>Fail Percentage</dt>
            <dd>{computePercentage(failed, executed) ?? "—"}%</dd>
          </div>
          <div>
            <dt>Execution Time</dt>
            <dd>{executionTimeMs !== null ? formatDuration(executionTimeMs) : "—"}</dd>
          </div>
        </dl>
      </section>

      {failedResults.length > 0 && (
        <section>
          <h3>Failed Test Details ({failedResults.length})</h3>
          <div className="failed-test-list">
            {failedResults.map((result) => (
              <FailedTestRow key={result.id} result={result} />
            ))}
          </div>
        </section>
      )}

      <section>
        <h3>Executed Test Cases ({results.length})</h3>
        <div className="executed-test-table-wrapper">
          <table className="executed-test-table">
            <thead>
              <tr>
                <th>Test Case ID</th>
                <th>Test Name</th>
                <th>Module</th>
                <th>Workflow</th>
                <th>Smoke</th>
                <th>Regression</th>
                <th>Status</th>
                <th>Duration</th>
                <th>Browser</th>
                <th>Environment</th>
                <th>Execution Timestamp</th>
              </tr>
            </thead>
            <tbody>
              {results.map((result) => (
                <tr key={result.id}>
                  <td>{result.testCaseId ?? "—"}</td>
                  <td>{result.title}</td>
                  <td>{result.module ?? "—"}</td>
                  <td>{result.workflow ?? "—"}</td>
                  <td>{result.smoke ? "Y" : "N"}</td>
                  <td>{result.regression ? "Y" : "N"}</td>
                  <td>
                    <span className={`run-status run-status--${FAILURE_STATUSES.has(result.status) ? "failed" : result.status}`}>
                      {result.status}
                    </span>
                  </td>
                  <td>{formatDuration(result.durationMs)}</td>
                  <td>{result.browser}</td>
                  <td>{result.environment}</td>
                  <td>{result.startedAt ? formatTimestamp(result.startedAt) : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
