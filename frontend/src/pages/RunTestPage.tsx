import { useEffect, useRef, useState } from "react";
import axios from "axios";
import { useTestConfig } from "../hooks/useTestConfig";
import { useTestRunStream } from "../hooks/useTestRunStream";
import { useModuleStats } from "../hooks/useModuleStats";
import { useTestRunResults } from "../hooks/useTestRunResults";
import { startTestRun, stopTestRun } from "../services/testRuns";
import { computeSelectedTestCount } from "../utils/testSelection";
import { RunResultsPanel } from "../components/RunResultsPanel";

export function RunTestPage() {
  const config = useTestConfig();
  const moduleStats = useModuleStats();
  const [productId, setProductId] = useState("");
  const [moduleId, setModuleId] = useState("");
  const [testTypes, setTestTypes] = useState<string[]>([]);
  const [reportTypes, setReportTypes] = useState<string[]>([]);
  const [browser, setBrowser] = useState("");
  const [environment, setEnvironment] = useState("");
  const [executionMode, setExecutionMode] = useState("Headless");
  const [workers, setWorkers] = useState("Auto");
  const [retries, setRetries] = useState(0);
  const [runId, setRunId] = useState<string | null>(null);
  const [isStarting, setIsStarting] = useState(false);
  const [startError, setStartError] = useState<string | null>(null);
  const [trackedStopRunId, setTrackedStopRunId] = useState<string | null>(null);
  const [isStopping, setIsStopping] = useState(false);
  const [stopError, setStopError] = useState<string | null>(null);
  const logRef = useRef<HTMLPreElement>(null);

  const { lines, status, finalRun } = useTestRunStream(runId);
  const isRunning = status === "running";
  const resultsState = useTestRunResults(finalRun ? runId : null);

  if (runId !== trackedStopRunId) {
    setTrackedStopRunId(runId);
    setIsStopping(false);
    setStopError(null);
  }

  async function handleStop() {
    if (!runId) return;
    setIsStopping(true);
    setStopError(null);
    try {
      await stopTestRun(runId);
    } catch (err) {
      const message =
        axios.isAxiosError(err) && typeof err.response?.data?.error === "string"
          ? err.response.data.error
          : "Failed to stop test run.";
      setStopError(message);
    } finally {
      setIsStopping(false);
    }
  }

  useEffect(() => {
    if (logRef.current) {
      logRef.current.scrollTop = logRef.current.scrollHeight;
    }
  }, [lines]);

  if (config.status === "loading") {
    return (
      <div className="run-test-page">
        <p>Loading test configuration...</p>
      </div>
    );
  }
  if (config.status === "error") {
    return (
      <div className="run-test-page">
        <p className="health-panel__error">Unable to load test configuration: {config.error}</p>
      </div>
    );
  }

  const {
    products,
    testTypes: availableTestTypes,
    reportTypes: availableReportTypes,
    browsers,
    environments,
    executionModes,
    workerOptions,
    retryOptions,
  } = config.data;
  const selectedProduct = products.find((product) => product.id === productId);
  const selectedModuleStats =
    moduleStats.status === "success"
      ? moduleStats.data.modules.find((m) => m.id === moduleId)
      : undefined;

  function toggleTestType(type: string) {
    setTestTypes((current) =>
      current.includes(type) ? current.filter((t) => t !== type) : [...current, type],
    );
  }

  function toggleReportType(type: string) {
    setReportTypes((current) =>
      current.includes(type) ? current.filter((t) => t !== type) : [...current, type],
    );
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setStartError(null);
    setIsStarting(true);
    try {
      const run = await startTestRun({
        productId,
        moduleId,
        testTypes,
        reportTypes,
        browser,
        environment,
        executionMode,
        workers,
        retries,
      });
      setRunId(run.id);
    } catch (err) {
      const message =
        axios.isAxiosError(err) && typeof err.response?.data?.error === "string"
          ? err.response.data.error
          : "Failed to start test run.";
      setStartError(message);
    } finally {
      setIsStarting(false);
    }
  }

  const canSubmit =
    productId && moduleId && testTypes.length > 0 && browser && environment && !isRunning;
  const selectedTotal = selectedModuleStats ? computeSelectedTestCount(selectedModuleStats, testTypes) : null;

  return (
    <div className="run-test-page">
      <div className="page-intro">
        <h1>Run Test</h1>
        <p>Configure a suite, kick it off, and watch results stream in live.</p>
      </div>

      <form className="run-test-form" onSubmit={handleSubmit}>
        <label>
          Product
          <select
            value={productId}
            disabled={isRunning}
            onChange={(e) => {
              setProductId(e.target.value);
              setModuleId("");
            }}
          >
            <option value="">Select a product</option>
            {products.map((product) => (
              <option key={product.id} value={product.id}>
                {product.name}
              </option>
            ))}
          </select>
        </label>

        <label>
          Module
          <select
            value={moduleId}
            onChange={(e) => setModuleId(e.target.value)}
            disabled={!selectedProduct || isRunning}
          >
            <option value="">Select a module</option>
            {selectedProduct?.modules.map((mod) => (
              <option key={mod.id} value={mod.id}>
                {mod.name}
              </option>
            ))}
          </select>
        </label>

        {selectedModuleStats && (
          <div className="test-selection-preview">
            <h3>Available Test Suites</h3>
            <table className="test-selection-table">
              <thead>
                <tr>
                  <th>Module</th>
                  <th>Workflows</th>
                  <th>Functional</th>
                  <th>Smoke</th>
                  <th>Regression</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>{selectedModuleStats.name}</td>
                  <td>{selectedModuleStats.totalWorkflows}</td>
                  <td>{selectedModuleStats.functionalTests}</td>
                  <td>{selectedModuleStats.smokeTests}</td>
                  <td>{selectedModuleStats.regressionTests}</td>
                </tr>
              </tbody>
            </table>
          </div>
        )}

        <fieldset disabled={isRunning}>
          <legend>Test Type</legend>
          {availableTestTypes.map((type) => (
            <label key={type} className="checkbox-label">
              <input
                type="checkbox"
                checked={testTypes.includes(type)}
                onChange={() => toggleTestType(type)}
              />
              {type}
              {selectedModuleStats && (
                <span className="text-muted">
                  {" "}
                  (
                  {type === "Functional"
                    ? selectedModuleStats.functionalTests
                    : type === "Smoke"
                      ? selectedModuleStats.smokeTests
                      : selectedModuleStats.regressionTests}
                  )
                </span>
              )}
            </label>
          ))}
          {selectedModuleStats && selectedTotal !== null && (
            <p className="test-selection-total">Selected Total: {selectedTotal} Test Cases</p>
          )}
        </fieldset>

        <fieldset disabled={isRunning}>
          <legend>Report Type</legend>
          {availableReportTypes.map((type) => (
            <label key={type} className="checkbox-label">
              <input
                type="checkbox"
                checked={reportTypes.includes(type)}
                onChange={() => toggleReportType(type)}
              />
              {type}
            </label>
          ))}
        </fieldset>

        <fieldset disabled={isRunning}>
          <legend>Execution Mode</legend>
          {executionModes.map((mode) => (
            <label key={mode} className="checkbox-label">
              <input
                type="radio"
                name="executionMode"
                checked={executionMode === mode}
                onChange={() => setExecutionMode(mode)}
              />
              {mode}
            </label>
          ))}
        </fieldset>

        <label>
          Workers
          <select value={workers} disabled={isRunning} onChange={(e) => setWorkers(e.target.value)}>
            {workerOptions.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        </label>

        <label>
          Retries
          <select
            value={retries}
            disabled={isRunning}
            onChange={(e) => setRetries(Number(e.target.value))}
          >
            {retryOptions.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        </label>

        <label>
          Browser
          <select value={browser} disabled={isRunning} onChange={(e) => setBrowser(e.target.value)}>
            <option value="">Select a browser</option>
            {browsers.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </select>
        </label>

        <label>
          Environment
          <select
            value={environment}
            disabled={isRunning}
            onChange={(e) => setEnvironment(e.target.value)}
          >
            <option value="">Select an environment</option>
            {environments.map((env) => (
              <option key={env} value={env}>
                {env}
              </option>
            ))}
          </select>
        </label>

        <button type="submit" disabled={!canSubmit || isStarting}>
          {isRunning ? "Running..." : "Run Test"}
        </button>
      </form>

      {startError && <p className="health-panel__error">{startError}</p>}

      {runId && (
        <div className="test-run-panel">
          <h2>
            Test run <span className={`run-status run-status--${status}`}>{status}</span>
            {isRunning && (
              <button
                type="button"
                className="stop-run-button"
                onClick={handleStop}
                disabled={isStopping}
              >
                {isStopping ? "Stopping..." : "Stop"}
              </button>
            )}
          </h2>
          {stopError && <p className="health-panel__error">{stopError}</p>}
          <pre className="test-run-log" ref={logRef}>
            {lines.join("\n")}
          </pre>
          {finalRun && (
            <>
              <p className="test-run-note">
                Exit code {finalRun.exitCode}. Some failures may be pre-existing known defects
                documented in LIMSTESTING&apos;s own bug reports, not new regressions.
              </p>
              {(finalRun.allureReportPath || finalRun.excelReportPath) && (
                <div className="report-links">
                  {finalRun.allureReportPath && (
                    <a href={finalRun.allureReportPath} target="_blank" rel="noreferrer">
                      View Allure Report
                    </a>
                  )}
                  {finalRun.excelReportPath && (
                    <a href={`/api/test-runs/${finalRun.id}/report/excel`}>Download Excel Report</a>
                  )}
                </div>
              )}
              {resultsState?.status === "success" && (
                <RunResultsPanel run={finalRun} results={resultsState.data} moduleStats={selectedModuleStats} />
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
