# API Design

## Conventions

- All backend routes are mounted under `/api` (see `backend/src/app.ts`).
- JSON in, JSON out. Request bodies are parsed with `express.json()`.
- Resource routes live in `backend/src/routes/<resource>.routes.ts` and are aggregated in `backend/src/routes/index.ts` under `/api/<resource>`.
- The authoritative API contract is [api/openapi.yaml](../api/openapi.yaml) — keep it in sync when adding or changing endpoints. This document explains *why* the API looks the way it does; the OpenAPI file is the precise, machine-readable *what*.
- Response/request shapes that both frontend and backend need should be defined in `shared/src/` (e.g. `HealthStatus`) so they can't drift.

## Error handling

- Errors are caught by the central `errorHandler` middleware (`backend/src/middleware/errorHandler.ts`) and returned as `{ "error": "<message>" }` with an appropriate status code. Don't `try/catch` and format errors ad hoc in individual controllers — throw, and let the middleware handle it.

## Current endpoints

| Method | Path                       | Description                                              |
| ------ | --------------------------- | ---------------------------------------------------------- |
| GET    | `/api/health`               | Returns backend status/service/timestamp                  |
| GET    | `/api/test-config`          | Returns available products (with their modules), test types, browsers, and environments for the "Run Test" form |
| POST   | `/api/test-runs`            | Starts a real Playwright run against LIMSTESTING for the given `TestRunRequest`. Returns `202` + a `TestRun` (with `id`) immediately — the run itself happens asynchronously. `400` for an unrecognized product/module/browser, `409` if a run is already in progress. |
| GET    | `/api/test-runs/:id/stream` | Server-Sent-Events stream of that run's output: `event: line` per stdout/stderr line (replays everything buffered so far, then streams live), followed by a final `event: done` with the finished `TestRun` (status + exit code), after which the connection closes. `404` for an unknown run id. |

See [api/openapi.yaml](../api/openapi.yaml) for the full schema (SSE is documented there descriptively, since OpenAPI 3.0 has no first-class streaming-response construct).

## `POST /api/test-runs` — why a whitelist, not string concatenation

`productId`/`moduleId`/`browser` in the request body originate from a web form, so `backend/src/agents/playwrightRunner.service.ts` never places them directly into the spawned command. They're looked up in fixed maps (`MODULE_SPEC_MAP`, `BROWSER_PROJECT_MAP`) first; an unrecognized value is rejected with `400` before anything is spawned. See [plans/DECISIONS.md](../plans/DECISIONS.md).

## Future direction

As the planner/worker layers are implemented, expect further resource-oriented endpoints (e.g. `/api/test-plans`, `/api/reports`) following the same controller → service → route pattern. Extending `POST /api/test-runs` to another module means adding an entry to `MODULE_SPEC_MAP` — see `backend/src/agents/README.md`.
