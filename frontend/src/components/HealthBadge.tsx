interface HealthBadgeProps {
  status: "ok" | "error";
}

export function HealthBadge({ status }: HealthBadgeProps) {
  return <span className={`health-badge health-badge--${status}`}>{status}</span>;
}
