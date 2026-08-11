# Prompt — Laboratory Module + Enterprise Reporting Integration (2026-08-01 17:10)

Verbatim user request:

---

> The current Laboratory implementation has reached a stable milestone.
>
> The following already exist: DOM knowledge, Functional analysis, Enterprise knowledge, Page Objects, Enterprise Test Catalogue, Playwright automation, Allure integration.
>
> Do NOT generate additional Playwright tests.
>
> Your task is to integrate the Laboratory module into the Enterprise Testing Platform.
>
> **Backend** — Update the backend so Laboratory becomes a managed module. The backend should automatically: discover Laboratory workflows, read the Enterprise Test Catalogue, show available Functional/Smoke/Regression suites, store execution history, store execution status, store report information. Do not hardcode values if they can be discovered.
>
> **Frontend** — Update the Enterprise Testing Portal. Add Laboratory as a selectable module. Display: Total Workflows, Functional Tests, Smoke Tests, Regression Tests, Automation Ready, Coverage %, Last Execution, Pass/Fail Summary. Allow users to select ☐ Functional ☐ Smoke ☐ Regression.
>
> **Reporting** — Update the Run Test screen. Allow users to select ONLY ☐ Allure Report ☐ Excel Report. After execution: generate Allure automatically, generate an Excel report automatically.
>
> **Allure Report** — Every failed test should contain: Failure Screenshot, Full Page Screenshot, Error Message, Playwright Trace (if enabled), Browser, Environment, Module, Workflow, Test Case ID, Priority, Severity.
>
> **Excel Report** — Generate an enterprise-friendly Excel report containing: Test Case ID, Module, Workflow, Test Name, Test Type, Smoke (Y/N), Regression (Y/N), Status, Duration, Browser, Environment, Execution Time, Error Summary, Failure Reason, Screenshot Path (if failed), Allure Report Link (if available). The Excel report should be readable by QA Leads, Managers and Clients.
>
> **Execution** — When the user clicks Run Test: Frontend → Backend → Execution Engine → Playwright → Allure Report → Excel Report → Dashboard.
>
> **Dashboard** — Display: Module, Workflow Count, Functional Tests, Smoke Tests, Regression Tests, Passed, Failed, Coverage %, Last Execution. Provide buttons: Download Allure Report, Download Excel Report.
>
> **Documentation** — Create docs/implementation-progress/YYYY-MM-DD-enterprise-reporting.md explaining: backend changes, frontend changes, reporting flow, Allure integration, Excel generation, remaining work. Write it in simple language.
>
> **Prompt Preservation** — Save Original Prompt, Execution Summary, Implementation Summary under prompts/platform-integration/.
>
> Stop after Enterprise Reporting integration is complete.
>
> (A trailing, garbled clarification, resolved via a direct question before starting: "module labratory nside laboratory registrtion and the pages we have dscovered today and field boy and emloyee maste comes in different module" — interpreted and confirmed as: Laboratory = Patient Registration + the 5 Laboratory pipeline pages; Employee Master and Field Boy Master remain a separate module.)

---

## Scope clarification made before starting

Two things were resolved before any code was written, both recorded in the approved implementation plan (`C:\Users\Admin\.claude\plans\mighty-wibbling-flurry.md`):
1. **Module scope**, via `AskUserQuestion`: confirmed Laboratory = Patient Registration + the 5 pipeline pages, with Employee Master/Field Boy Master staying a separate, unrelated module.
2. **Everything else** was researched directly against the live portal codebase (which turned out to already have substantial execution/discovery infrastructure not previously known) before a plan was written and approved via `ExitPlanMode`.

## Context this request was made in

Immediately followed the completed Laboratory Playwright automation phase (15 tests across 6 spec files, Allure metadata already built via `utils/allureMeta.js`, see LIMSTESTING's `prompts/automation-generation/`), which itself followed the completed Enterprise Test Catalogue (`knowledge/test-design/laboratory/MasterTestCatalogue.md`, see `prompts/test-catalogue/`) and the completed Page Object Model pass (see `prompts/pom-generation/`) — all in the separate LIMSTESTING repository. This request is the first task in this whole engagement whose actual code changes live primarily in the **portal** project (`d:\Users\Admin\Desktop\enterprise testing platform`), not LIMSTESTING, which is why this prompt-preservation set and the implementation-progress doc were created here instead.
