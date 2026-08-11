import { isLocatorNotFoundFailure, looksLikeStaleAuthPattern, type ParsedTestResult } from "../agents/runLogParser.js";
import type { LocatorFailureClassification } from "./types.js";

/**
 * A real classification step, not "any failure is a healing candidate" —
 * see plans/DECISIONS.md. Reuses the exact same evidence-shape reasoning
 * already verified in Step 6 against real captured failures, including the
 * critical negative case: a genuine assertion mismatch (PREG-P-005) must
 * never be classified as a locator failure.
 */
export function classifyFailure(
  allResults: ParsedTestResult[],
  target: ParsedTestResult,
): LocatorFailureClassification {
  if (looksLikeStaleAuthPattern(allResults)) return "stale-auth";
  if (target.status !== "failed") return "other";
  if (isLocatorNotFoundFailure(target)) return "locator-failure";
  return "assertion-failure";
}
