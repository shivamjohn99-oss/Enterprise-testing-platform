# Step 10 — Enterprise Features

---

# Goal

Wrap everything built in Steps 1–9 with the governance, security, and visibility layer an enterprise deployment actually requires (§16 Security & Governance, §26 Logging & Audit Trail, §24 Executive Dashboard, §23 Report Agent's role-specific outputs). This step adds no new AI reasoning capability — it makes every prior capability safe to expose to more than one trusted operator on a local machine, and gives non-engineering stakeholders (managers, executives) a reason to open the portal at all.

---

# Objectives

- Authentication and authorization (RBAC) — today, every endpoint built in Steps 1–9, including the ones that spawn local processes and write to LIMSTESTING's source, is completely open. This is the single biggest gap this step closes.
- Encrypted secrets — AI provider API keys (Step 5) and any other credentials currently rely on plain environment variables; formalize how these are stored/rotated in a real deployment.
- A complete audit trail — every consequential action (a test run triggered, a healing report approved/applied, a test plan approved) attributable to a specific authenticated user, not just logged as an anonymous system event.
- Approval workflows as a first-class concept, generalizing the ad hoc approve/reject patterns already introduced individually in Step 8 (test plans) and Step 9 (healing) into one consistent mechanism.
- Role-specific reporting (§23) and an Executive Dashboard (§24) — the "for managers, developers, executives, and business users" promise from §1 has had nothing built toward it until this step; everything before this is QA/engineer-facing.

---

# Features

- **Auth**: session or token-based login (decide which per the portal's own `docs/UI_DESIGN.md` / `docs/TASKS.md` open items — this step is where that long-deferred decision finally has to be made, since RBAC has no meaning without it).
- **RBAC**: at minimum, distinguish QA Engineer (can trigger runs, review/approve healing and test plans), Developer (read access to runs/analysis, no approval rights), Manager/Executive (dashboard/reports only, no execution rights), Admin (everything, including confidence-threshold and provider configuration).
- **Encrypted secrets**: move AI provider credentials (and any future ones) out of plain `.env` values into a proper secrets mechanism appropriate to the deployment target — scope this to "don't hardcode or commit secrets, and don't leave them world-readable on disk," not to a specific vendor secrets-manager product, since that choice depends on where this is actually deployed.
- **Audit log**: every write-worthy action (run triggered, plan/healing approved or rejected, healing applied, config changed) recorded with actor, timestamp, before/after state where applicable. This generalizes and formalizes the `ai_call_logs` table already introduced in Step 5 rather than replacing it.
- **Approval workflow engine**: one shared `approvals` concept used by both Step 8 (test plans) and Step 9 (healing reports), instead of each maintaining its own bespoke `approval_status` field independently — a refactor of those two steps' approval handling onto a shared mechanism, done once both have enough real usage to know what the shared shape should actually be.
- **Report Agent**: role-specific report generation (§15/§23) — an executive summary (pass/fail trends, release-readiness signal, risk areas) distinct from a technical failure report (what Step 6 already produces per-run) distinct from historical trend reporting (leverages Step 2's persisted run history).
- **Executive Dashboard**: a UI surface built for the non-technical roles — regression health at a glance, trends over time, no raw logs.

---

# Folder changes

| Path | Change |
| --- | --- |
| `backend/src/auth/` (**new**) | Login, session/token handling, RBAC middleware |
| `backend/src/report/` (**existing placeholder → implemented**) | `executiveReport.ts`, `technicalReport.ts`, `trendReport.ts` |
| `backend/src/report/README.md` | Replace placeholder content |
| `backend/src/governance/` (**new**) | `auditLog.ts`, `approvalEngine.ts`, `secretsConfig.ts` |
| `frontend/src/pages/` | Add `LoginPage.tsx`, `DashboardPage.tsx` |
| `frontend/src/hooks/` | Add `useAuth.ts`, session-aware variants of existing data hooks (gated by role where relevant) |

---

# APIs

| Method | Path | Purpose |
| --- | --- | --- |
| POST | `/api/auth/login` | Authenticate |
| POST | `/api/auth/logout` | End session |
| GET | `/api/auth/me` | Current user + role |
| GET | `/api/audit-log?actor=&action=&from=&to=` | Query the audit trail |
| GET | `/api/reports/executive?range=` | Executive summary report |
| GET | `/api/reports/technical/:testRunId` | Technical failure report for a run (formalizes Step 6's output into a presentable report) |
| GET | `/api/reports/trends?module=&range=` | Historical trend report |
| GET | `/api/dashboard/summary` | Aggregated data backing the Executive Dashboard UI |

Every existing endpoint from Steps 2–9 additionally requires: an `Authorization`-equivalent credential, and role-appropriate middleware enforcement (e.g., `POST /api/healing-reports/:id/apply` restricted to roles permitted to write to LIMSTESTING).

---

# Database changes

- `users`: `id`, `email`/`username`, `password_hash` (or external-identity-provider reference), `role`, `created_at`.
- `audit_log`: `id`, `actor_user_id`, `action`, `resource_type`, `resource_id`, `before_state` (JSON, nullable), `after_state` (JSON, nullable), `created_at`.
- `approvals`: `id`, `resource_type` (`test_plan_scenario` / `healing_report`), `resource_id`, `status`, `approved_by`, `approved_at`, `notes` — the shared mechanism Steps 8/9 migrate onto.
- Every prior step's tables (`test_runs`, `bug_analyses`, `test_plans`, `healing_reports`, etc.) gain a `created_by`/`triggered_by` foreign key to `users`, added retroactively — this step is also where "who did this" becomes answerable for everything built earlier, not just from this point forward.

---

# UI changes

- Login/logout flow; every existing page gated behind authentication.
- Role-appropriate navigation — a Manager/Executive role never sees the raw "Run Test" trigger or healing-approval queue, only dashboard/reports.
- New Executive Dashboard: regression pass-rate trend, known-defect count by severity, recent AI-agent activity summary (how many bug analyses, plans, healing attempts — activity, not raw logs).
- Replace the current simple tab-state navigation (`App.tsx`, a deliberate stopgap since the portal's earliest scaffold — see the portal's own `plans/DECISIONS.md`) with real routing, now that there are enough distinct, role-gated pages to justify it.

---

# Backend changes

- Every route file from Steps 2–9 gains auth/RBAC middleware.
- `backend/src/middleware/` gains `requireAuth.ts`, `requireRole.ts`.
- `backend/src/config/env.ts` gains session/token secret configuration, sourced the same way existing secrets are (environment configuration, never hardcoded — consistent with this project's established convention).

---

# Sequence Diagram

```
Browser ──▶ POST /api/auth/login ──▶ session/token issued
Browser ──▶ (any protected route, e.g. POST /api/test-runs)
   │  Authorization header/cookie
   ▼
requireAuth.ts ──▶ requireRole.ts ──▶ (route handler, unchanged business logic from earlier steps)
   │
   ▼
auditLog.ts records { actor, action, resource, before/after }
```

---

# Data Flow

1. A user authenticates; a session/token is issued with their role attached.
2. Every subsequent request to any endpoint built in Steps 2–9 passes through `requireAuth`/`requireRole` before reaching that step's existing, unmodified business logic.
3. Any write action additionally passes through `auditLog.ts`, recording who did what to what, before/after state where meaningful.
4. Approval actions (Step 8 scenarios, Step 9 healing reports) route through the shared `approvalEngine.ts` instead of each maintaining independent status logic.
5. Report/dashboard endpoints aggregate data that already exists from every prior step (run history, bug analyses, healing reports, test plans) — this step adds no new data collection beyond auth/audit itself, only new ways of viewing what's already collected.

---

# Dependencies

- Every prior step — this is explicitly the capstone step, wrapping Steps 1–9's endpoints and data rather than adding independent new domain logic (aside from auth/audit/reporting themselves).

---

# Acceptance Criteria

- [ ] No endpoint from any earlier step is reachable without authentication.
- [ ] Role restrictions are enforced server-side (verified by attempting a restricted action as a non-privileged role and confirming rejection, not just hiding the button client-side).
- [ ] Every write action across the whole system produces an audit-log entry attributable to a real user.
- [ ] An Executive/Manager-role user can view the dashboard and reports without being able to trigger a test run or apply a healing recommendation.
- [ ] Test-plan approval (Step 8) and healing-report approval (Step 9) both operate through the shared `approvals` table/engine.
- [ ] The executive report, technical report, and trend report each return real, correct data derived from actual historical runs/analyses — not placeholder content.

---

# Testing Checklist

- [ ] Attempt every Step 2–9 endpoint unauthenticated; confirm all are rejected.
- [ ] Log in as each defined role; confirm each can do exactly what its role permits and nothing more (explicit negative tests for restricted actions, not just positive tests for permitted ones).
- [ ] Trigger a representative action from each earlier step (a test run, a bug analysis, a test-plan approval, a healing approval+apply) while authenticated; confirm each produces a correct audit-log entry.
- [ ] Generate all three report types against real historical data accumulated from testing the earlier steps; manually verify accuracy against the underlying raw data.
- [ ] Confirm secrets (AI provider keys, session secret) are not present in any committed file, log output, or client-visible response.

---

# Risks

- **Retrofitting auth onto nine already-built steps is inherently riskier than building it in from step one** — the main risk here is an endpoint accidentally left unprotected. Mitigate with the "attempt every endpoint unauthenticated" testing-checklist item treated as exhaustive, not spot-checked.
- **Role model may not match real organizational needs** until it's used by real people in each role — treat the initial four-role model as a reasonable starting point, not a final design; expect it to need revision after real usage.
- **Secrets handling is easy to under-scope.** "Encrypted secrets" done superficially (e.g., an encrypted value whose decryption key sits next to it) provides false confidence. Scope this proportionally to actual deployment risk — a single-operator local tool has a different real threat model than a multi-tenant cloud deployment; don't over-engineer for the latter if this is staying the former.

---

# Future Improvements

- Single sign-on / integration with an existing enterprise identity provider, if one exists in the target organization, instead of a portal-local user store.
- Finer-grained permissions than four coarse roles (e.g., per-module access control), once real usage shows coarse roles are insufficient.
- Real-time dashboard updates (currently implied as poll/refresh-based) via the same Server-Sent-Events mechanism Step 2 already established for run streaming, if dashboard staleness becomes a real complaint.
