import { useState } from "react";
import { DashboardPage } from "./pages/DashboardPage";
import { RunTestPage } from "./pages/RunTestPage";
import { RunHistoryPage } from "./pages/RunHistoryPage";
import { AutonomousTestPage } from "./pages/AutonomousTestPage";
import { useHealthStatus } from "./hooks/useHealthStatus";

type Tab = "home" | "run-test" | "autonomous-test" | "run-history";

const TABS: { id: Tab; label: string }[] = [
  { id: "home", label: "Dashboard" },
  { id: "run-test", label: "Run Test" },
  { id: "autonomous-test", label: "Autonomous Testing" },
  { id: "run-history", label: "History" },
];

function SystemStatus() {
  const health = useHealthStatus();
  const isOk = health.status === "success" && health.data.status === "ok";
  const isError = health.status === "error" || (health.status === "success" && health.data.status !== "ok");
  const variant = isOk ? "ok" : isError ? "error" : "";

  return (
    <span className={`system-status ${variant ? `system-status--${variant}` : ""}`}>
      <span className="system-status__dot" />
      {health.status === "loading" && "Checking systems…"}
      {isOk && "All systems operational"}
      {isError && "Backend unreachable"}
    </span>
  );
}

function App() {
  const [tab, setTab] = useState<Tab>("home");

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="app-brand">
          <span className="app-brand__mark" aria-hidden="true">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
              <path
                d="M5 12.5l4.5 4.5L19 7"
                stroke="currentColor"
                strokeWidth="2.75"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </span>
          <span className="app-brand__text">
            <span className="app-brand__name">Enterprise Testing Platform</span>
            <span className="app-brand__tagline">QA Automation Command Center</span>
          </span>
        </div>

        <nav className="app-nav">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              className={tab === t.id ? "active" : ""}
              onClick={() => setTab(t.id)}
            >
              {t.label}
            </button>
          ))}
        </nav>

        <div className="app-header__status">
          <SystemStatus />
        </div>
      </header>

      <div className="app-content">
        {tab === "home" && <DashboardPage />}
        {tab === "run-test" && <RunTestPage />}
        {tab === "autonomous-test" && <AutonomousTestPage />}
        {tab === "run-history" && <RunHistoryPage />}
      </div>
    </div>
  );
}

export default App;
