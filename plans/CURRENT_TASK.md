# Current Task

## What

Connected the portal to the user's existing LIMSTESTING Playwright project (`D:\ITDose\LIMSTESTING`) so pressing "Run Test" for Patient Registration actually kicks off a real test run against the live UAT app, with live streaming output.

## Why

Previous session left `RunTestPage` as a mock — submitting just displayed the payload. The user explicitly asked to connect the portal's frontend/backend to their existing LIMS testing project so pressing "Run" for Patient Registration starts a real run.

## Expected Output

- `POST /api/test-runs` spawns the Playwright CLI in the LIMSTESTING checkout for the selected module/browser/test-type.
- `GET /api/test-runs/:id/stream` streams live output via SSE.
- `RunTestPage` shows a live-scrolling log and a running/passed/failed status badge instead of a static payload dump.
- LIMSTESTING's `PatientRegistration.spec.js` gets real `@smoke` tags on a representative subset so "Smoke" is a genuinely fast run.
- Full documentation/plans/logs updates per the repo's standing workflow rules.

## Status

Complete. Verified with two real runs against the live UAT app (not mocked): the first uniformly failed all 7 smoke tests due to a stale LIMSTESTING auth session (diagnosed, not a portal bug — see [plans/LEARNINGS.md](LEARNINGS.md)); after regenerating that session, a second run produced 6 passed / 1 genuine app-level failure, streamed live end-to-end and confirmed visually in a real browser (screenshots of both the running and finished states). Two real bugs were found and fixed live during this verification (Windows `spawn` needing `shell: true`, and a stuck-lock edge case) — see [plans/DECISIONS.md](DECISIONS.md) and [plans/LEARNINGS.md](LEARNINGS.md). `npm run lint` and `npm run build` both pass. See [plans/NEXT_TASK.md](NEXT_TASK.md) for what's next.
