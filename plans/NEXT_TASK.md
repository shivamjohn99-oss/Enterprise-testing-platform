# Next Task

## What should be built after the current task

No specific next task has been requested yet. Reasonable candidates, in rough priority order (see [docs/TASKS.md](../docs/TASKS.md) and [docs/ROADMAP.md](../docs/ROADMAP.md)):

1. Extend the same pattern (spec mapping + `@smoke` tags) to LIMSTESTING's other modules (Employee Master, Field Boy Master) so they're runnable from the portal too, not just Patient Registration.
2. Persist test-run history (currently in-memory only — lost on backend restart) once a database is chosen.
3. Surface a clearer "session may be stale" hint in the UI when a run fails 100% of its tests, instead of requiring the user to recognize that pattern from the log (see [plans/KNOWN_ISSUES.md](KNOWN_ISSUES.md)).
4. Authentication for the portal itself — no auth exists yet; every endpoint, including the one that spawns local processes, is currently open.
5. Real routing (React Router or similar) once there are more than two pages — current tab-state nav is a deliberate stopgap (see [plans/DECISIONS.md](DECISIONS.md)).

Confirm with the user before starting any of these — don't assume priority.
