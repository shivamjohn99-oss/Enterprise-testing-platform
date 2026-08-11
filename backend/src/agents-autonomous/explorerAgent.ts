/**
 * Explorer Agent — CLEAN INTERFACE / STUB.
 *
 * Per docs/implementation-plan/autonomous-testing-mode.md, decision 5:
 * generic autonomous exploration of an arbitrary application URL is
 * explicitly NOT implemented in this phase. This module exists so the
 * orchestrator has a stable call site to depend on, and so the next phase
 * has a defined contract to fill in rather than a gap to design from
 * scratch.
 *
 * What already exists and IS reusable when this gets built out:
 * - backend/src/healing/domExplorer.ts's DomExplorerSession is a generic,
 *   already-working Playwright session wrapper — chromium.launch(), a
 *   .capture(url?) method returning an ARIA snapshot + interactive elements
 *   + screenshot for ANY url, and a hard assertSafeToClick() guard against
 *   ever clicking a submit/save-shaped element. It is not LIMSTESTING-
 *   specific. This is the right low-level primitive to build the real
 *   Explorer Agent on.
 *
 * What is NOT reusable as-is:
 * - backend/src/workflow-discovery/workflowWalker.ts's WALKERS map is a set
 *   of hand-scripted, per-LIMSTESTING-module click sequences (e.g.
 *   walkPatientRegistration). It answers "what does this ALREADY-KNOWN
 *   module's flow look like," not "given an arbitrary URL and a natural-
 *   language instruction, decide what to explore next." Building that
 *   decision loop (likely AI-driven: capture → ask Claude what to do next →
 *   act → repeat) is the real work of a future phase, not something this
 *   stub should approximate with more per-module scripting.
 */

export interface ExploreRequest {
  url: string;
  instruction: string;
}

export interface ExploreResult {
  status: "skipped";
  message: string;
}

export async function exploreApplication(_request: ExploreRequest): Promise<ExploreResult> {
  return {
    status: "skipped",
    message:
      "Generic application exploration is not yet implemented — this stage is a stub. " +
      "See backend/src/agents-autonomous/explorerAgent.ts for the reusable primitive (DomExplorerSession) " +
      "a future phase would build this on.",
  };
}
