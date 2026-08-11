import type { ModuleStats, OverallExecutionSummary } from "@enterprise-testing-portal/shared";
import { useModuleStats } from "../hooks/useModuleStats";
import { useHealthStatus } from "../hooks/useHealthStatus";
import { HealthBadge } from "../components/HealthBadge";
import { formatTimestamp } from "../utils/formatTimestamp";

function formatDuration(ms: number): string {
  return `${(ms / 1000).toFixed(1)}s`;
}

function OverallStatCards({ overall }: { overall: OverallExecutionSummary }) {
  return (
    <div className="overall-stats-grid">
      <article className="stat-card">
        <span className="stat-card__label">Last Execution</span>
        <span className="stat-card__value">
          {overall.lastExecution ? (
            <>
              <span className={`run-status run-status--${overall.lastExecution.status}`}>
                {overall.lastExecution.status}
              </span>{" "}
              {formatTimestamp(overall.lastExecution.startedAt)}
            </>
          ) : (
            <span className="text-muted">Never run</span>
          )}
        </span>
      </article>
      <article className="stat-card">
        <span className="stat-card__label">Latest Pass Rate</span>
        <span className="stat-card__value">
          {overall.latestPassRatePct === null ? "—" : `${overall.latestPassRatePct}%`}
        </span>
      </article>
      <article className="stat-card">
        <span className="stat-card__label">Latest Fail Rate</span>
        <span className="stat-card__value">
          {overall.latestFailRatePct === null ? "—" : `${overall.latestFailRatePct}%`}
        </span>
      </article>
      <article className="stat-card">
        <span className="stat-card__label">Average Execution Time</span>
        <span className="stat-card__value">
          {overall.averageExecutionTimeMs === null ? "—" : formatDuration(overall.averageExecutionTimeMs)}
        </span>
      </article>
      <article className="stat-card">
        <span className="stat-card__label">Total Executions</span>
        <span className="stat-card__value">{overall.totalExecutions}</span>
      </article>
      <article className="stat-card">
        <span className="stat-card__label">Automation Coverage</span>
        <span className="stat-card__value">
          {overall.automationCoveragePct === null ? "N/A" : `${overall.automationCoveragePct}%`}
        </span>
      </article>
    </div>
  );
}

function ModuleCard({ module }: { module: ModuleStats }) {
  return (
    <article className="module-card">
      <h3>{module.name}</h3>

      <dl className="module-card__stats">
        <div>
          <dt>Total Workflows</dt>
          <dd>{module.totalWorkflows}</dd>
        </div>
        <div>
          <dt>Functional Tests</dt>
          <dd>{module.functionalTests}</dd>
        </div>
        <div>
          <dt>Smoke Tests</dt>
          <dd>{module.smokeTests}</dd>
        </div>
        <div>
          <dt>Regression Tests</dt>
          <dd>{module.regressionTests}</dd>
        </div>
        <div>
          <dt>Automation Ready</dt>
          <dd>{module.automationReady}</dd>
        </div>
        <div>
          <dt>Coverage %</dt>
          <dd>{module.coveragePct === null ? "N/A" : `${module.coveragePct}%`}</dd>
        </div>
      </dl>

      <div className="module-card__execution">
        <span className="module-card__label">Last Execution</span>
        {module.lastExecution ? (
          <span>
            <span className={`run-status run-status--${module.lastExecution.status}`}>
              {module.lastExecution.status}
            </span>{" "}
            {formatTimestamp(module.lastExecution.startedAt)}
          </span>
        ) : (
          <span className="text-muted">Never run</span>
        )}
      </div>

      <div className="module-card__execution">
        <span className="module-card__label">Pass / Fail</span>
        {module.passFailSummary ? (
          <span>
            <span className="pass-fail__passed">{module.passFailSummary.passed} passed</span>
            {" / "}
            <span className="pass-fail__failed">{module.passFailSummary.failed} failed</span>
            {` (of ${module.passFailSummary.total})`}
          </span>
        ) : (
          <span className="text-muted">No results yet</span>
        )}
      </div>

      <div className="module-card__actions">
        {module.allureReportPath ? (
          <a href={module.allureReportPath} target="_blank" rel="noreferrer">
            Download Allure Report
          </a>
        ) : (
          <span className="module-card__action-disabled">Download Allure Report</span>
        )}
        {module.lastExecution && module.excelReportPath ? (
          <a href={`/api/test-runs/${module.lastExecution.runId}/report/excel`}>Download Excel Report</a>
        ) : (
          <span className="module-card__action-disabled">Download Excel Report</span>
        )}
      </div>
    </article>
  );
}

export function DashboardPage() {
  const stats = useModuleStats();
  const health = useHealthStatus();

  return (
    <main className="dashboard-page">
      <div className="page-intro">
        <h1>Dashboard</h1>
        <p>Real-time visibility into test coverage, execution history, and defect reports across every product.</p>
      </div>

      {health.status === "error" && (
        <section className="health-panel">
          <p className="health-panel__error">Unable to reach backend: {health.error}</p>
        </section>
      )}
      {health.status === "success" && health.data.status !== "ok" && (
        <section className="health-panel">
          <p>
            <HealthBadge status={health.data.status} /> {health.data.service} as of{" "}
            {formatTimestamp(health.data.timestamp)}
          </p>
        </section>
      )}

      {stats.status === "loading" && <p>Loading module stats...</p>}
      {stats.status === "error" && (
        <p className="health-panel__error">Unable to load module stats: {stats.error}</p>
      )}
      {stats.status === "success" && (
        <>
          <OverallStatCards overall={stats.data.overall} />
          <div className="section-heading">
            <h2>Modules</h2>
            <span className="section-heading__meta">{stats.data.modules.length} tracked</span>
          </div>
          <div className="module-grid">
            {stats.data.modules.map((module) => (
              <ModuleCard key={module.id} module={module} />
            ))}
          </div>
        </>
      )}
    </main>
  );
}
