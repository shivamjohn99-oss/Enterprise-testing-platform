# planner/

The Test Planner Agent (Step 8): turns a high-level testing goal into a concrete, human-reviewed test plan grounded in real app structure — never code, never auto-committed to LIMSTESTING.

`testPlannerAgent.generatePlan(goal, module)` pulls bounded context (locators, business rules, known defects, discovered workflow — everything Step 4's knowledge base has for the module) via `ai/contextBuilder`, calls `ai/agentManager.dispatch("test-planning", ...)`, and parses the response into `ProposedScenario[]`. Unlike Step 6/7, a test plan has no meaningful value without a real LLM response — an AI failure here is a real error (502), not a degraded-but-useful fallback.

Every scenario is checked against Step 3's real, existing test-case titles for the module (`utils/wordOverlap.ts`, same conservative "several real overlapping words, not a loose fraction" calibration as Step 6's known-defect matcher) and flagged with `duplicatesExistingTestId` if a strong match is found — proposed coverage that already exists is visible, not silently duplicated.

Every scenario starts `reviewStatus: "pending"`. `planExport.ts` only ever includes `"approved"` scenarios — enforced in code, not just the UI — formatted to mirror LIMSTESTING's own `test-design/<Module>/<Category>.md` categorization.

API: `POST /api/test-plans`, `GET /api/test-plans/:id`, `PATCH /api/test-plans/:id/scenarios/:scenarioId`, `GET /api/test-plans/:id/export`.
