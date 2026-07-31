# Coding Standard

## General

- TypeScript everywhere; `strict` mode is on (`tsconfig.base.json`). Don't add `any` to work around a type error — fix the type.
- Formatting is handled entirely by Prettier (`npm run format`). Don't hand-format code or argue with Prettier's output in review — change `.prettierrc.json` instead if a rule is genuinely wrong for the project.
- Linting is handled by ESLint (`npm run lint`). A PR should not introduce new lint errors. Warnings are worth a look but not automatically blocking.
- No unused variables/params — if a parameter must exist for a signature (e.g. Express error middleware's 4th argument) but isn't used, prefix it with `_`.

## Backend (`backend/`)

- Keep `controllers/` thin: parse the request, call a `service`, shape the response. Business logic belongs in `services/`, not controllers.
- Route wiring lives in `routes/`; one file per resource (e.g. `health.routes.ts`), aggregated in `routes/index.ts`.
- Config/env access goes through `config/env.ts` — don't read `process.env` directly elsewhere, so there's one place that knows what environment variables exist and what their defaults are.
- Relative imports must include the `.js` extension (e.g. `import { getHealth } from "../controllers/health.controller.js"`) — this is required by the `NodeNext` module resolution used for the backend's ESM output, even though the source files are `.ts`.

## Frontend (`frontend/`)

- Components in `components/` should be presentational and reusable; page-level composition belongs in `pages/`.
- All backend calls go through `services/` — components and hooks should never call `fetch`/`axios` directly.
- Data-fetching state belongs in a `hooks/` hook (see `useHealthStatus.ts` for the pattern: a small `ApiState<T>` union of loading/success/error).
- Shared types that cross the frontend/backend boundary belong in `shared/`, not duplicated in `frontend/src/types/`.

## Shared (`shared/`)

- Only put things here that both `frontend` and `backend` genuinely need (types, and later, validation schemas). Don't move something here "just in case" — see [plans/DECISIONS.md](../plans/DECISIONS.md) for the reasoning on keeping this minimal.

## Commits

- Keep commits scoped to one logical change. Reference the relevant `plans/` task where useful.
