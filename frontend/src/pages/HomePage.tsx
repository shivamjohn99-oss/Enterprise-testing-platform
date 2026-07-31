import { useHealthStatus } from "../hooks/useHealthStatus";
import { HealthBadge } from "../components/HealthBadge";
import { formatTimestamp } from "../utils/formatTimestamp";

export function HomePage() {
  const health = useHealthStatus();

  return (
    <main className="home-page">
      <h1>Enterprise Testing Portal</h1>
      <p>Web portal for the Enterprise Autonomous Testing Platform.</p>

      <section className="health-panel">
        <h2>Backend status</h2>
        {health.status === "loading" && <p>Checking backend...</p>}
        {health.status === "error" && (
          <p className="health-panel__error">Unable to reach backend: {health.error}</p>
        )}
        {health.status === "success" && (
          <p>
            <HealthBadge status={health.data.status} /> {health.data.service} as of{" "}
            {formatTimestamp(health.data.timestamp)}
          </p>
        )}
      </section>
    </main>
  );
}
