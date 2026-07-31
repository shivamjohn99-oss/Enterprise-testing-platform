# agents/

Talks to the external Playwright execution framework repository (LIMSTESTING) — dispatching test runs and tracking their lifecycle.

`playwrightRunner.service.ts` spawns the Playwright CLI as a child process in the LIMSTESTING checkout (path from `LIMS_TESTING_PROJECT_PATH`), maps portal module/browser selections to a spec file + `--project` via a fixed whitelist (never raw string concatenation — see [plans/DECISIONS.md](../../../plans/DECISIONS.md)), and exposes an in-memory run registry (one active run at a time) that `controllers/testRuns.controller.ts` streams to the frontend over Server-Sent Events.

Currently only wired up for the Patient Registration module. Extending to another module means adding an entry to `MODULE_SPEC_MAP` (and, if that module's spec has no tags yet, adding `@smoke` tags to a representative subset the same way it was done for `PatientRegistration.spec.js`).
