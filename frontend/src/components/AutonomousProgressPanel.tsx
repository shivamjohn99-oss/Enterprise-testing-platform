import type { AutonomousStageEvent, AutonomousStageId } from "@enterprise-testing-portal/shared";

/** The full fixed stage vocabulary — see docs/implementation-plan/autonomous-testing-mode.md "Autonomous UI States". Only stages that actually occurred (present in `events`) render, in the order they occurred. */
const STAGE_LABELS: Record<AutonomousStageId, string> = {
  request_received: "Request received",
  identifying_application: "Identifying application",
  checking_catalogue: "Checking catalogue",
  planning: "Planning",
  exploring: "Exploring",
  generating: "Generating tests",
  validating: "Validating",
  executing: "Executing",
  analyzing_failures: "Analysing failures",
  healing: "Healing",
  reporting: "Generating report",
};

const STATUS_ICON: Record<AutonomousStageEvent["status"], string> = {
  started: "●",
  completed: "✓",
  skipped: "–",
  blocked: "⊘",
  error: "✕",
};

export function AutonomousProgressPanel({ events }: { events: AutonomousStageEvent[] }) {
  if (events.length === 0) return null;

  return (
    <ol className="autonomous-stage-list">
      {events.map((event, index) => (
        <li key={`${event.stage}-${index}`} className={`autonomous-stage autonomous-stage--${event.status}`}>
          <span className="autonomous-stage__icon" aria-hidden="true">
            {STATUS_ICON[event.status]}
          </span>
          <span className="autonomous-stage__body">
            <span className="autonomous-stage__label">{STAGE_LABELS[event.stage]}</span>
            <span className="autonomous-stage__message">{event.message}</span>
          </span>
        </li>
      ))}
    </ol>
  );
}
