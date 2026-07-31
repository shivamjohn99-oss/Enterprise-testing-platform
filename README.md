# Enterprise Testing Portal

The web portal half of the Enterprise Autonomous Testing Platform. This repository is **not** the Playwright test-execution framework — that lives in a separate repository. This portal is the React/Express application that will eventually plan, trigger, and report on test runs executed by that external framework.

## Stack

| Layer          | Technology                     |
| -------------- | ------------------------------- |
| Frontend       | React + Vite + TypeScript       |
| Backend        | Node.js + Express + TypeScript  |
| Shared code    | TypeScript workspace package    |
| Code quality   | ESLint + Prettier               |
| Package manager| npm (workspaces)                |

## Quick start

```bash
npm install          # installs frontend, backend, and shared workspaces
npm run dev           # runs frontend (http://localhost:5173) and backend (http://localhost:4000) together
```

See [docs/SETUP_GUIDE.md](docs/SETUP_GUIDE.md) for full setup details, and [docs/FOLDER_STRUCTURE.md](docs/FOLDER_STRUCTURE.md) for what lives where.

## Documentation map

- [docs/PROJECT_OVERVIEW.md](docs/PROJECT_OVERVIEW.md) — what this project is and why it exists
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — system architecture
- [docs/ROADMAP.md](docs/ROADMAP.md) — where the project is headed
- [docs/TASKS.md](docs/TASKS.md) — task backlog
- [docs/CHANGELOG.md](docs/CHANGELOG.md) — notable changes over time
- [docs/SETUP_GUIDE.md](docs/SETUP_GUIDE.md) — local dev setup
- [docs/FOLDER_STRUCTURE.md](docs/FOLDER_STRUCTURE.md) — annotated folder tree
- [docs/CODING_STANDARD.md](docs/CODING_STANDARD.md) — coding conventions
- [docs/API_DESIGN.md](docs/API_DESIGN.md) — API design conventions
- [docs/UI_DESIGN.md](docs/UI_DESIGN.md) — UI design conventions

## Live project tracking

This repository maintains a self-updating planning/logging system so any contributor (human or AI) can pick up context immediately:

- [plans/MASTER_PLAN.md](plans/MASTER_PLAN.md) — vision, progress, upcoming work
- [plans/CURRENT_TASK.md](plans/CURRENT_TASK.md) / [plans/NEXT_TASK.md](plans/NEXT_TASK.md) — what's being built right now and next
- [plans/COMPLETED_TASKS.md](plans/COMPLETED_TASKS.md) — history of finished work
- [plans/DECISIONS.md](plans/DECISIONS.md) — architectural decisions and their reasoning
- [plans/KNOWN_ISSUES.md](plans/KNOWN_ISSUES.md) / [plans/LEARNINGS.md](plans/LEARNINGS.md) — issues and lessons learned
- [logs/activity-log.md](logs/activity-log.md) — timestamped log of every significant action taken in this repo
