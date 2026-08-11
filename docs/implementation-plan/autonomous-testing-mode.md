# Autonomous Testing Mode — Implementation Plan

## Objective

Add a second testing mode to the existing Enterprise Testing Platform.

Mode 1 remains unchanged.

Mode 2 allows a user to provide an application URL and testing instruction and prepares the platform for AI-driven autonomous testing.

---

## Mode 1 — Existing Automation

DO NOT MODIFY.

Existing flow remains:

Frontend
→ Existing Backend
→ Existing Execution Engine
→ Playwright
→ Existing Tests
→ Existing Reports

Mode 1 must continue working exactly as before.

---

# Mode 2 — Autonomous Testing

Add:

Existing Automation | Autonomous Testing

Autonomous Testing UI should contain:

- Application URL
- Testing instruction
- Environment
- Browser
- Start Autonomous Testing

Example:

URL:
https://lims.example.com

Instruction:
"Test Patient Registration and identify functional issues."

---

# Backend

Add a separate autonomous-testing flow.

Suggested APIs:

POST /api/autonomous/runs

GET /api/autonomous/runs/:id

GET /api/autonomous/runs/:id/status

GET /api/autonomous/runs/:id/results

Reuse existing backend services wherever possible.

Do NOT create a second Playwright execution engine.

---

# AI Orchestrator

Add an orchestration service responsible for:

1. Receive autonomous testing request.
2. Identify application/module/scope.
3. Check Test Catalogue.
4. Decide whether suitable automation exists.
5. If tests exist → select existing tests.
6. If tests do not exist → initiate discovery/planning/generation flow.
7. Coordinate agents.
8. Receive agent results.
9. Decide next action.
10. Produce final result.

The Orchestrator does not directly perform browser automation.

---

# Agents

Create/extend clear interfaces for:

## Test Planner Agent

Determines what should be tested.

Input:
- User request
- Application/module
- Catalogue
- Available knowledge

Output:
- Test plan
- Existing test IDs and/or scenarios

---

## Explorer Agent

Used when application exploration is required.

Potential capabilities:
- Browser exploration
- DOM inspection
- Page discovery
- Workflow discovery

Use existing Playwright/MCP capabilities if available.

If not available, create a clean interface and mark it as pending.

---

## Test Generator Agent

Used when suitable automation does not exist.

Responsible for generating candidate:
- Test scenarios
- Playwright tests
- Page objects where required

Never silently overwrite existing automation.

---

## Execution Agent

Calls the existing Execution Service.

Do not duplicate Playwright execution logic.

---

## Healing Agent

Handles appropriate locator failures.

Output:
- Candidate locator
- Confidence
- Recommended action

Do not automatically modify source code permanently.

---

## Bug Analysis Agent

Analyzes failures and classifies them as:

- Application defect
- Test defect
- Locator issue
- Environment issue
- Data issue

---

## Report Agent

Produces structured autonomous-run results using the existing reporting infrastructure where possible.

---

# Agent Contract

Every agent should have:

- Input
- Tools
- Output
- Failure handling
- Next action

Use structured JSON outputs.

Do not expose chain-of-thought.

---

# Decision Flow

User
↓
AI Orchestrator
↓
Check Test Catalogue
↓
Are suitable tests available?

YES:
→ Select existing tests
→ Existing Execution Engine
→ Playwright

NO:
→ Knowledge/Discovery
→ Test Planner
→ Test Generator
→ Validate
→ Existing Execution Engine
→ Playwright

Then:

Results
↓
Failure Analysis
↓
Healing if applicable
↓
Bug Analysis
↓
Report

---

# API Key

The Anthropic API key is NOT available yet.

Therefore:

- Do not hard-code API keys.
- Read ANTHROPIC_API_KEY from environment configuration.
- Mode 1 must work without the key.
- Mode 2 UI must work without the key.
- Mode 2 backend must gracefully report that AI is not configured.
- Do not fake real Claude responses.
- Once the key is added, the AI service should be able to use it without architectural changes.

Expected configuration:

ANTHROPIC_API_KEY=

Use the existing AI_MODEL configuration.

---

# Autonomous UI States

Show progress such as:

1. Request received
2. Application identified
3. Checking catalogue
4. Existing tests found OR no suitable tests
5. Planning
6. Exploring
7. Generating tests
8. Validating
9. Executing
10. Analysing failures
11. Healing
12. Generating report

Only display stages that actually occur.

---

# Result Screen

Display:

- Application
- URL
- Scope
- Execution ID
- Tests discovered
- Existing tests selected
- New tests generated
- Tests executed
- Passed
- Failed
- Healing attempts
- Potential bugs
- Final status

Reuse existing report components where possible.

---

# Architecture Rules

AI Orchestrator
→ Coordinates workflow

Agents
→ Perform specialized AI tasks

Test Catalogue
→ Inventory of existing automation

Knowledge/RAG
→ Relevant application/business knowledge

MCP
→ Tool access where required

Execution Service
→ Executes tests

Playwright
→ Deterministic browser automation

Reporting
→ Results and evidence

---

# Scope for This Implementation

IMPLEMENT NOW:

- Mode 2 UI
- Autonomous testing backend routes
- Orchestrator interface/service
- Agent interfaces/contracts
- Catalogue integration point
- Existing execution integration
- AI configuration handling
- Autonomous run status/result model
- Professional UI states

DO NOT IMPLEMENT YET:

- Full production-grade autonomous exploration
- Complex RAG/vector database
- LangChain migration
- LangGraph migration
- Automatic permanent source-code modification
- Production-wide autonomous crawling
- Destructive autonomous actions

These are future phases.

---

# API-Key-Ready Architecture

When ANTHROPIC_API_KEY becomes available:

Mode 2 should be able to execute:

User request
→ AI Orchestrator
→ Claude
→ Agents
→ Tools
→ Execution
→ Analysis
→ Report

without redesigning Mode 2.

---

# Acceptance Criteria

1. Existing Mode 1 works exactly as before.
2. User can switch to Autonomous Testing.
3. User can enter URL and instruction.
4. Autonomous request reaches backend.
5. Backend creates an autonomous run.
6. Orchestrator interface exists.
7. Agent boundaries are defined.
8. Existing Execution Engine is reused.
9. Missing API key does not crash the application.
10. UI clearly shows AI is not configured.
11. No fake AI results are presented as real.
12. Existing tests are not modified unnecessarily.
13. No duplicate Playwright execution engine is created.