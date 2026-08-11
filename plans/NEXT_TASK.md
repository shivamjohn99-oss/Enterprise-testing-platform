# Next Task

## What should be built after the current task

Per the user's explicit instruction, Steps 6–9 are complete and we stop here — Step 10 is not to be started without being asked. A few things worth doing before or alongside Step 10, whenever picked back up:

1. **Verify the live Claude API round-trip** once a real `ANTHROPIC_API_KEY` is available — this closes the one remaining verification gap for Step 5, and unlocks real verification of Step 6's full-LLM-analysis path, Step 8's scenario generation, and Step 9's AI-sourced candidate generation. See [plans/KNOWN_ISSUES.md](KNOWN_ISSUES.md).
2. **Decide on the Step 9 scratch demo files** (`pages/_HealingDemoScratch.page.js`, `tests/_HealingDemoScratch.spec.js` in LIMSTESTING) — keep, revert, or delete. Left in place deliberately so the real `apply` diff stays reviewable.
3. **Step 10** (Enterprise Features — auth/RBAC, encrypted secrets, audit/AI-decision logging, approval workflows, Executive Dashboard, Report Agent) is the final step in the roadmap, and depends on everything built so far since it's the governance/visibility layer over all prior AI output.

Do not begin Step 10 until explicitly asked, per the same "implement only the requested step, stop, wait" discipline used for every step so far.
