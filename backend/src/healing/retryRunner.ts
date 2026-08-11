import type { DomExplorerSession } from "./domExplorer.js";
import type { CandidateLocator } from "./types.js";

export interface RetryOutcome {
  attempted: boolean;
  result: string;
}

/**
 * "Retry" here is a live, isolated check against the real current page —
 * never LIMSTESTING's source — of the one thing that actually determines
 * whether a locator-shaped fix works: does the candidate selector resolve
 * to exactly one visible element right now. It does not re-execute the
 * original test's full business-logic assertions (that would require
 * generically understanding arbitrary test intent, out of scope); it
 * verifies the specific, load-bearing precondition for any locator fix.
 * See plans/DECISIONS.md.
 */
export async function retryWithCandidate(
  session: DomExplorerSession,
  candidate: CandidateLocator,
): Promise<RetryOutcome> {
  try {
    const locator = session.page.locator(candidate.selector);
    const count = await locator.count();

    if (count === 0) {
      return {
        attempted: true,
        result: `Candidate selector "${candidate.selector}" resolved to 0 elements on the live page — does not fix the failure.`,
      };
    }
    if (count > 1) {
      return {
        attempted: true,
        result: `Candidate selector "${candidate.selector}" resolved to ${count} elements (ambiguous) — not a clean fix.`,
      };
    }

    const visible = await locator.first().isVisible();
    return {
      attempted: true,
      result: visible
        ? `Candidate selector "${candidate.selector}" resolves to exactly one visible element on the live page — likely fixes the failure.`
        : `Candidate selector "${candidate.selector}" resolves to one element, but it is not currently visible.`,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return { attempted: true, result: `Retry check failed: ${message}` };
  }
}
