# Project Overview

## What this is

The **Enterprise Testing Portal** is the web application for an Enterprise Autonomous Testing Platform. It is the human (and eventually AI-agent) facing surface for planning, triggering, monitoring, and reviewing automated test runs.

## What this is NOT

This repository does **not** contain the test-execution engine. Actually running browser automation is the job of a separate Playwright framework repository. This portal's backend is designed (via `backend/src/agents`, `planner`, `worker`, `report`) to eventually call out to that framework — not to reimplement it.

## Why it exists

Enterprises running large test suites need more than a raw automation framework — they need:

- A place to define and trigger test plans without touching code
- Visibility into run history, flakiness, and trends
- A knowledge layer that lets an autonomous planner make good decisions about what to test and when

This portal is that layer.

## Current state (as of 2026-07-31)

The project is a freshly scaffolded skeleton: a working React frontend and Express backend that can talk to each other (proven via a `/api/health` endpoint), full tooling (TypeScript, ESLint, Prettier), and the folder structure this platform will grow into. No product features are implemented yet — see [ROADMAP.md](ROADMAP.md) and [TASKS.md](TASKS.md) for what's next.
