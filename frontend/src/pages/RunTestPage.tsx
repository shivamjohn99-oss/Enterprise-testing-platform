import { useEffect, useRef, useState } from "react";
import axios from "axios";
import { useTestConfig } from "../hooks/useTestConfig";
import { useTestRunStream } from "../hooks/useTestRunStream";
import { startTestRun } from "../services/testRuns";

export function RunTestPage() {
  const config = useTestConfig();
  const [productId, setProductId] = useState("");
  const [moduleId, setModuleId] = useState("");
  const [testTypes, setTestTypes] = useState<string[]>([]);
  const [browser, setBrowser] = useState("");
  const [environment, setEnvironment] = useState("");
  const [runId, setRunId] = useState<string | null>(null);
  const [isStarting, setIsStarting] = useState(false);
  const [startError, setStartError] = useState<string | null>(null);
  const logRef = useRef<HTMLPreElement>(null);

  const { lines, status, finalRun } = useTestRunStream(runId);
  const isRunning = status === "running";

  useEffect(() => {
    if (logRef.current) {
      logRef.current.scrollTop = logRef.current.scrollHeight;
    }
  }, [lines]);

  if (config.status === "loading") return <p>Loading test configuration...</p>;
  if (config.status === "error") {
    return <p className="health-panel__error">Unable to load test configuration: {config.error}</p>;
  }

  const { products, testTypes: availableTestTypes, browsers, environments } = config.data;
  const selectedProduct = products.find((product) => product.id === productId);

  function toggleTestType(type: string) {
    setTestTypes((current) =>
      current.includes(type) ? current.filter((t) => t !== type) : [...current, type],
    );
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setStartError(null);
    setIsStarting(true);
    try {
      const run = await startTestRun({ productId, moduleId, testTypes, browser, environment });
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

  return (
    <div className="run-test-page">
      <h1>Run Test</h1>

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
            </label>
          ))}
        </fieldset>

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
          </h2>
          <pre className="test-run-log" ref={logRef}>
            {lines.join("\n")}
          </pre>
          {finalRun && (
            <p className="test-run-note">
              Exit code {finalRun.exitCode}. Some failures may be pre-existing known defects
              documented in LIMSTESTING&apos;s own bug reports, not new regressions — see{" "}
              <code>docs/PatientRegistration-BugReport.md</code> in that repo, or run{" "}
              <code>npm run report</code> / <code>npm run allure</code> there for the full report.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
