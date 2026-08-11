import { useState } from "react";
import axios from "axios";
import { useTestConfig } from "../hooks/useTestConfig";
import { useAutonomousRunStream } from "../hooks/useAutonomousRunStream";
import { startAutonomousRun } from "../services/autonomous";
import { AutonomousProgressPanel } from "../components/AutonomousProgressPanel";
import { AutonomousResultPanel } from "../components/AutonomousResultPanel";

export function AutonomousTestPage() {
  const config = useTestConfig();
  const [url, setUrl] = useState("");
  const [instruction, setInstruction] = useState("");
  const [environment, setEnvironment] = useState("");
  const [browser, setBrowser] = useState("");
  const [runId, setRunId] = useState<string | null>(null);
  const [isStarting, setIsStarting] = useState(false);
  const [startError, setStartError] = useState<string | null>(null);

  const { stages, finalRun, isRunning } = useAutonomousRunStream(runId);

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

  const { browsers, environments } = config.data;
  const canSubmit = url.trim() && instruction.trim() && environment && browser && !isRunning;

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setStartError(null);
    setIsStarting(true);
    try {
      const run = await startAutonomousRun({ url, instruction, environment, browser });
      setRunId(run.id);
    } catch (err) {
      const message =
        axios.isAxiosError(err) && typeof err.response?.data?.error === "string"
          ? err.response.data.error
          : "Failed to start autonomous testing run.";
      setStartError(message);
    } finally {
      setIsStarting(false);
    }
  }

  return (
    <div className="run-test-page">
      <div className="page-intro">
        <h1>Autonomous Testing</h1>
        <p>
          Give it an application URL and a plain-language instruction — it checks existing coverage first, and only
          reaches for AI when nothing already covers what you asked for.
        </p>
      </div>

      <form className="run-test-form" onSubmit={handleSubmit}>
        <label style={{ gridColumn: "span 2" }}>
          Application URL
          <input
            type="url"
            placeholder="https://lims.example.com"
            value={url}
            disabled={isRunning}
            onChange={(e) => setUrl(e.target.value)}
            required
          />
        </label>

        <label style={{ gridColumn: "span 2" }}>
          Testing Instruction
          <textarea
            placeholder='e.g. "Test Patient Registration and identify functional issues."'
            value={instruction}
            disabled={isRunning}
            onChange={(e) => setInstruction(e.target.value)}
            rows={3}
            required
          />
        </label>

        <label>
          Environment
          <select value={environment} disabled={isRunning} onChange={(e) => setEnvironment(e.target.value)}>
            <option value="">Select an environment</option>
            {environments.map((env) => (
              <option key={env} value={env}>
                {env}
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

        <p className="test-run-note" style={{ gridColumn: "span 2", margin: 0 }}>
          Stages that need AI (planning, test generation) will be clearly marked "blocked" if ANTHROPIC_API_KEY isn't
          configured yet — everything else still runs.
        </p>

        <button type="submit" disabled={!canSubmit || isStarting}>
          {isRunning ? "Running..." : "Start Autonomous Testing"}
        </button>
      </form>

      {startError && <p className="health-panel__error">{startError}</p>}

      {runId && (
        <div className="test-run-panel">
          <h2>
            Autonomous run{" "}
            <span className={`run-status run-status--${finalRun ? (finalRun.status === "completed" ? "passed" : "error") : "running"}`}>
              {finalRun ? finalRun.status.replace(/_/g, " ") : "running"}
            </span>
          </h2>
          <AutonomousProgressPanel events={stages} />
          {finalRun && <AutonomousResultPanel run={finalRun} />}
        </div>
      )}
    </div>
  );
}
