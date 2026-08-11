/**
 * Best-effort extraction of per-test results and failure evidence from
 * Playwright's "list" reporter output (the format captured verbatim in
 * test_run_logs — see database/db.ts). Same accepted-brittleness posture as
 * repository-analysis's parsers: grounded against real captured run logs,
 * not guessed. See plans/DECISIONS.md.
 */

export interface ParsedTestResult {
  testId: string | null;
  title: string;
  status: "passed" | "failed";
  specFile: string | null;
  lineNumber: number | null;
  durationText: string | null;
  errorMessage: string | null;
  errorLocator: string | null;
  errorBlock: string | null;
}

const STATUS_LINE = /^\s*(ok|x)\s+\d+\s+\[(\w+)\]\s+›\s+(\S+):(\d+):(\d+)\s+›\s+(.+)$/;
const FAILURE_HEADER = /^\s*\d+\)\s+\[(\w+)\]\s+›\s+(.+?)\s*$/;
const SUMMARY_LINE = /^\s*\d+\s+(failed|passed|skipped|flaky)\b/;
const NEXT_FAILURE_HEADER = /^\s*\d+\)\s+\[/;
const DURATION_SUFFIX = /\(([\d.]+m?s)\)\s*$/;
const TEST_ID_PREFIX = /^([A-Z][A-Z0-9]*-[A-Z][A-Z0-9]*-\d+)/;

function lastSegment(rest: string): string {
  const segments = rest.split(" › ");
  return (segments[segments.length - 1] ?? rest).trim();
}

function extractTestId(titleLike: string): string | null {
  return TEST_ID_PREFIX.exec(titleLike)?.[1] ?? null;
}

export function parseRunLog(logLines: string[]): ParsedTestResult[] {
  const results = new Map<string, ParsedTestResult>();

  for (const line of logLines) {
    const match = STATUS_LINE.exec(line);
    if (!match) continue;
    const [, mark, , specFile, lineStr, , rest] = match;
    if (!rest || !specFile) continue;

    const last = lastSegment(rest);
    const durationMatch = DURATION_SUFFIX.exec(last);
    const withoutDuration = durationMatch ? last.slice(0, durationMatch.index).trim() : last;
    const testId = extractTestId(withoutDuration);
    const key = testId ?? withoutDuration;

    results.set(key, {
      testId,
      title: withoutDuration,
      status: mark === "ok" ? "passed" : "failed",
      specFile,
      lineNumber: lineStr ? Number(lineStr) : null,
      durationText: durationMatch?.[1] ?? null,
      errorMessage: null,
      errorLocator: null,
      errorBlock: null,
    });
  }

  for (let i = 0; i < logLines.length; i++) {
    const line = logLines[i];
    if (line === undefined) continue;
    const header = FAILURE_HEADER.exec(line);
    if (!header?.[2]) continue;

    const last = lastSegment(header[2]);
    const testId = extractTestId(last);
    const key = testId ?? last;

    const blockLines: string[] = [];
    for (let j = i + 1; j < logLines.length; j++) {
      const next = logLines[j];
      if (next === undefined) break;
      if (NEXT_FAILURE_HEADER.test(next) || SUMMARY_LINE.test(next)) break;
      blockLines.push(next);
    }
    const blockText = blockLines.join("\n").trim();
    const errorMatch = /^\s*Error:\s*(.+)$/m.exec(blockText);
    const locatorMatch = /^\s*Locator:\s*(.+)$/m.exec(blockText);

    const existing = results.get(key);
    if (existing) {
      existing.errorMessage = errorMatch?.[1]?.trim() ?? blockText.split("\n")[0]?.trim() ?? null;
      existing.errorLocator = locatorMatch?.[1]?.trim() ?? null;
      existing.errorBlock = blockText || null;
    }
  }

  return [...results.values()];
}

export function getFailedTests(logLines: string[]): ParsedTestResult[] {
  return parseRunLog(logLines).filter((result) => result.status === "failed");
}

/**
 * A uniform, wide-spanning failure across unrelated locators is the
 * signature of a stale LIMSTESTING auth session (see plans/LEARNINGS.md),
 * not N independent app defects or N independent locator problems. Detected
 * conservatively: nearly every test in the run failed, AND at least two of
 * those failures are locator-not-found-shaped on genuinely different
 * selectors (ruling out "one broken shared setup step that happens to
 * affect two tests" as a false positive).
 */
export function looksLikeStaleAuthPattern(results: ParsedTestResult[]): boolean {
  if (results.length < 3) return false;
  const failed = results.filter((result) => result.status === "failed");
  const failureRatio = failed.length / results.length;
  if (failureRatio < 0.85) return false;

  const distinctLocators = new Set(
    failed
      .filter((result) => isLocatorNotFoundFailure(result))
      .map((result) => result.errorLocator)
      .filter((locator): locator is string => Boolean(locator)),
  );
  return distinctLocators.size >= 2;
}

/**
 * Distinguishes "the element was never found" (a real locator problem) from
 * "the element was found repeatedly but an assertion about its state kept
 * failing" (a genuine app/business-logic failure) — Playwright's
 * `expect(locator).toXxx()` retry loop logs "waiting for locator(...)" in
 * both cases, so the decisive signal is whether "resolved to" ever appears.
 * Verified against a real captured failure (PREG-P-005, an assertion
 * mismatch that must NOT be classified as a locator failure) and the
 * documented shape of a genuine timeout (no "resolved to" line at all).
 */
export function isLocatorNotFoundFailure(result: ParsedTestResult): boolean {
  const summary = result.errorMessage ?? "";
  const block = result.errorBlock ?? summary;
  if (!summary) return false;

  const isAssertionStyle = /^expect\(/i.test(summary);
  const mentionsWaitingForLocator = /waiting for locator/i.test(block);
  const everResolved = /resolved to/i.test(block);

  if (isAssertionStyle) {
    return mentionsWaitingForLocator && !everResolved;
  }

  const isRawActionTimeout = /^(locator|page)\.\w+:\s*Timeout/i.test(summary);
  return isRawActionTimeout || (mentionsWaitingForLocator && !everResolved);
}
