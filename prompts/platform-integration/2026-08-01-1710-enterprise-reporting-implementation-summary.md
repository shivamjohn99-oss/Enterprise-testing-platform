# Implementation Summary — Laboratory Module + Enterprise Reporting Integration (2026-08-01 17:10)

Structured technical reference. See the execution summary for narrative/decisions and the plain-language doc (`docs/implementation-progress/2026-08-01-enterprise-reporting.md`) for a non-technical explanation.

## New API surface

| Endpoint | Purpose |
|---|---|
| `GET /api/modules` | Returns `ModuleStats[]` — the Dashboard's per-module card data, computed live on every request |
| `GET /api/test-runs/:id/report/allure` | Redirects to the run's static Allure report, 404 if none exists |
| `GET /api/test-runs/:id/report/excel` | Downloads the run's generated `.xlsx`, 404 if none exists |
| `GET /reports/allure/:runId/...` | Static file mount serving each run's generated Allure HTML report directly |

`POST /api/test-runs` and `GET /api/test-config` unchanged in shape except `TestRunRequest` gaining `reportTypes: string[]` and `TestConfig` gaining `reportTypes: string[]` + `testTypes` now including `"Functional"`.

## New backend files

| File | Role |
|---|---|
| `backend/src/modules/moduleDefinitions.ts` | Single module registry (id, name, productId, workflowSlugs, optional catalogueDir) |
| `backend/src/modules/workflowFileResolver.ts` | Resolves a module's workflowSlugs to real on-disk spec file paths |
| `backend/src/modules/moduleStatsService.ts` | Combines registry + catalogue parser + spec parser + latest run into `ModuleStats[]` |
| `backend/src/repository-analysis/catalogueParser.ts` | Header-driven parser for `MasterTestCatalogue.md`'s markdown tables |
| `backend/src/services/reporting/playwrightResultsParser.ts` | Parses Playwright's JSON reporter output into per-test rows |
| `backend/src/services/reporting/allureService.ts` | Writes `environment.properties` + invokes `allure generate` |
| `backend/src/services/reporting/excelService.ts` | Builds the enterprise Excel report via `exceljs` |
| `backend/src/controllers/modules.controller.ts`, `routes/modules.routes.ts` | `GET /api/modules` |

## Modified backend files

`shared/src/index.ts` (new types below) · `backend/src/repository-analysis/specParser.ts` (regex fix + exported `extractTestCaseId`) · `backend/src/services/testConfig.service.ts` (derives from registry) · `backend/src/agents/playwrightRunner.service.ts` (rewritten — multi-file spawn, suite grep, reporting hooks) · `backend/src/database/db.ts` (schema additions) · `backend/src/database/testRunsRepository.ts` (new columns/functions + `test_run_results` repository) · `backend/src/controllers/testRuns.controller.ts` + `routes/testRuns.routes.ts` (download routes) · `backend/src/app.ts` (static Allure mount) · `backend/src/knowledge/ingestion/markdownIngester.ts` (derives module-name map from registry) · `backend/package.json` (+`exceljs`) · `backend/src/routes/index.ts` (mounts `/api/modules`)

## New/modified shared types (`shared/src/index.ts`)

- `TestRunRequest.reportTypes: string[]` (new field)
- `TestConfig.reportTypes: string[]` (new field)
- `TestRun`: new optional fields `moduleId`, `totalTests`, `passedCount`, `failedCount`, `allureReportPath`, `excelReportPath`
- `TestRunResult` (new interface) — one parsed test result row
- `ModuleStats` / `ModuleStatsResponse` (new interfaces) — the Dashboard shape

## Database schema changes (`backend/src/database/db.ts`)

- `test_runs` gains: `module_id`, `total_tests`, `passed_count`, `failed_count`, `allure_report_path`, `excel_report_path` (all nullable, additive `ALTER TABLE`, idempotent across restarts)
- New table `test_run_results` (`id`, `run_id`, `test_case_id`, `title`, `status`, `duration_ms`, `error_message`, `screenshot_path`), indexed on `run_id`

## New frontend files

| File | Role |
|---|---|
| `frontend/src/pages/DashboardPage.tsx` | Module cards + health badge, replaces `HomePage.tsx` (deleted) |
| `frontend/src/services/modules.ts`, `hooks/useModuleStats.ts` | `/api/modules` client + `ApiState` hook |

## Modified frontend files

`frontend/src/pages/RunTestPage.tsx` (Report Type checkboxes, report-link display on completion) · `frontend/src/App.tsx` (Dashboard replaces Home tab) · `frontend/src/styles/index.css` (module-card/report-link styles)

## LIMSTESTING changes (external repo)

- `playwright.config.js`: added `'json'` reporter (output path controlled via `PLAYWRIGHT_JSON_OUTPUT_NAME` env var set by the portal per-run); `screenshot` changed from `'only-on-failure'` to `{ mode: 'only-on-failure', fullPage: true }`
- `package.json`: added `allure-commandline` devDependency

## Live verification results (real data, not illustrative)

- `GET /api/modules` (laboratory): `totalWorkflows: 7, functionalTests: 87, smokeTests: 19, regressionTests: 62, automationReady: 15, coveragePct: 17`
- One real Smoke run (`moduleId: "laboratory"`): 18 tests executed, 13 passed / 5 failed, Excel report generated and column-verified, Allure generation failed with the expected "JAVA_HOME not set" error and did not affect run completion
