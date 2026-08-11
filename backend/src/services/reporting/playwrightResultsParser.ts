import { readFileSync } from "node:fs";
import type { TestRunResult } from "@enterprise-testing-portal/shared";
import { extractTestCaseId } from "../../repository-analysis/specParser.js";

/**
 * A minimal, partial shape of Playwright's built-in JSON reporter output —
 * only the fields this parser actually reads. Suites nest arbitrarily (a
 * file-level suite containing a describe-level suite containing specs), so
 * specs are collected via a recursive walk rather than assuming one fixed
 * depth.
 */
interface PlaywrightJsonAttachment {
  name: string;
  path?: string;
  /** Small text attachments (like utils/labTest.js's Console Logs / Network Logs) are inlined base64 here instead of written to a file. */
  body?: string;
  contentType: string;
}

interface PlaywrightJsonTestResult {
  status: "passed" | "failed" | "timedOut" | "skipped" | "interrupted";
  duration: number;
  startTime?: string;
  errors?: { message?: string }[];
  /** The stack trace lives on this singular field, not inside errors[] — confirmed against a real run's JSON output. */
  error?: { message?: string; stack?: string };
  attachments?: PlaywrightJsonAttachment[];
}

function decodeTextAttachment(attachments: PlaywrightJsonAttachment[] | undefined, name: string): string | undefined {
  const attachment = attachments?.find((a) => a.name === name);
  if (!attachment?.body) return undefined;
  return Buffer.from(attachment.body, "base64").toString("utf-8");
}

interface PlaywrightJsonTest {
  results: PlaywrightJsonTestResult[];
}

interface PlaywrightJsonSpec {
  title: string;
  tests: PlaywrightJsonTest[];
}

interface PlaywrightJsonSuite {
  specs?: PlaywrightJsonSpec[];
  suites?: PlaywrightJsonSuite[];
}

interface PlaywrightJsonReport {
  suites: PlaywrightJsonSuite[];
}

function collectSpecs(suite: PlaywrightJsonSuite): PlaywrightJsonSpec[] {
  const own = suite.specs ?? [];
  const nested = (suite.suites ?? []).flatMap(collectSpecs);
  return [...own, ...nested];
}

/**
 * Reads the Playwright JSON reporter's output file for one run and flattens
 * it into one row per (spec × attempt) — a spec normally has exactly one
 * test result unless Playwright retried it, in which case only the LAST
 * result is kept (the one that determined the spec's final outcome), same
 * as what a human reading the HTML report would consider "the result."
 */
export function parsePlaywrightJsonResults(jsonOutputPath: string): Omit<TestRunResult, "id" | "runId">[] {
  const raw = readFileSync(jsonOutputPath, "utf-8");
  const report = JSON.parse(raw) as PlaywrightJsonReport;

  const specs = report.suites.flatMap(collectSpecs);
  const results: Omit<TestRunResult, "id" | "runId">[] = [];

  for (const spec of specs) {
    for (const test of spec.tests) {
      const lastResult = test.results[test.results.length - 1];
      if (!lastResult) continue;

      const screenshot = lastResult.attachments?.find((a) => a.name === "screenshot");
      const isFailure = lastResult.status !== "passed" && lastResult.status !== "skipped";

      results.push({
        testCaseId: extractTestCaseId(spec.title),
        title: spec.title,
        status: lastResult.status,
        durationMs: lastResult.duration,
        startedAt: lastResult.startTime,
        errorMessage: lastResult.error?.message ?? lastResult.errors?.[0]?.message,
        stackTrace: lastResult.error?.stack,
        screenshotPath: screenshot?.path,
        // Console/Network Logs are attached by LIMSTESTING's utils/labTest.js
        // for every test, but only kept here for failures — the only place
        // the UI shows them, and keeping the DB bounded matters more for
        // hundreds of passing tests than it does for a handful of failures.
        consoleLogs: isFailure ? decodeTextAttachment(lastResult.attachments, "Console Logs") : undefined,
        networkLogs: isFailure ? decodeTextAttachment(lastResult.attachments, "Network Logs") : undefined,
      });
    }
  }

  return results;
}

export function summarizeResults(results: Omit<TestRunResult, "id" | "runId">[]): {
  total: number;
  passed: number;
  failed: number;
  skipped: number;
} {
  const total = results.length;
  const passed = results.filter((r) => r.status === "passed").length;
  const skipped = results.filter((r) => r.status === "skipped").length;
  // "Failed" for summary purposes covers every non-passing, non-skipped
  // outcome (failed/timedOut/interrupted) — distinguishing those three from
  // each other matters for an individual test's own Status column, but not
  // for the run-level pass/fail/skip breakdown the user asked for.
  const failed = total - passed - skipped;
  return { total, passed, failed, skipped };
}
