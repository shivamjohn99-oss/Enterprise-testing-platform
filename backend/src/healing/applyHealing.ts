import { readFileSync, writeFileSync } from "node:fs";
import * as repo from "../database/healingReportsRepository.js";
import { bestCandidate } from "./confidenceScorer.js";
import { HealingError } from "./healingAgent.js";
import type { HealingReport } from "./types.js";

/**
 * The single highest-consequence action in this entire roadmap — the only
 * point anywhere in this system that writes to LIMSTESTING's hand-owned
 * source. `apply` is impossible on a report that isn't already "approved"
 * (enforced here, not just hidden in the UI), and the write itself is a
 * single, precise, targeted string replacement of exactly one locator's
 * selector value — never a full-file rewrite — so the resulting diff is
 * minimal and easy to review or revert. See plans/DECISIONS.md.
 */
function replaceLocatorSelector(
  filePath: string,
  locatorName: string,
  newSelectorValue: string,
): { before: string; after: string } {
  const content = readFileSync(filePath, "utf-8");
  const linePattern = new RegExp(`^([ \\t]*this\\.${locatorName}\\s*=\\s*.*?)(['"\`])([^'"\`]*)(['"\`])(.*)$`, "m");
  const match = linePattern.exec(content);
  if (!match) {
    throw new HealingError(`Could not find a locator named "${locatorName}" in ${filePath}.`, 500);
  }

  const before = match[0];
  const after = `${match[1]}${match[2]}${newSelectorValue}${match[4]}${match[5]}`;
  const updatedContent = content.slice(0, match.index) + after + content.slice(match.index + before.length);

  writeFileSync(filePath, updatedContent, "utf-8");
  return { before, after };
}

export function applyReport(id: string): HealingReport {
  const report = repo.getReport(id);
  if (!report) throw new HealingError(`Unknown healing report: ${id}`, 404);
  if (report.approvalStatus !== "approved") {
    throw new HealingError(
      `Report must be "approved" before it can be applied (current status: "${report.approvalStatus}").`,
      409,
    );
  }
  if (!report.targetFile || !report.targetLocatorName) {
    throw new HealingError("This report has no resolvable target file/locator — cannot apply.", 400);
  }

  const top = bestCandidate(report.candidateLocators);
  if (!top) {
    throw new HealingError("This report has no candidate locator to apply.", 400);
  }

  replaceLocatorSelector(report.targetFile, report.targetLocatorName, top.selector);

  const appliedAt = new Date().toISOString();
  repo.updateApplied(id, appliedAt);
  return { ...report, approvalStatus: "applied", appliedAt };
}
