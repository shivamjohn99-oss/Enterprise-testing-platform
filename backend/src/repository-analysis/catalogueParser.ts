import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";

export interface CatalogueTestCase {
  testCaseId: string;
  requirement: string;
  pageObject: string | null;
  workflow: string | null;
  smoke: boolean;
  regression: boolean;
}

export interface ModuleCatalogue {
  workflows: string[];
  testCases: CatalogueTestCase[];
}

const SECTION_START_PATTERN = /^##\s+Functional Test Case Traceability Matrix/;
const SECTION_END_PATTERN = /^##\s+/;
const SUBSECTION_PATTERN = /^###\s+(.+)$/;
const WORKFLOW_IN_HEADING_PATTERN = /Workflow:\s*(.+)$/i;
const TABLE_ROW_PATTERN = /^\|(.+)\|\s*$/;
const SEPARATOR_ROW_PATTERN = /^\|[\s\-:|]+\|\s*$/;

function splitRow(line: string): string[] {
  const match = TABLE_ROW_PATTERN.exec(line);
  if (!match?.[1]) return [];
  return match[1].split("|").map((cell) => cell.trim().replace(/`/g, ""));
}

function findColumnIndex(headers: string[], startsWith: string): number {
  return headers.findIndex((header) => header.toLowerCase().startsWith(startsWith.toLowerCase()));
}

/**
 * Header-driven, not positional — the Cross-Page section's table has an
 * extra explicit "Workflow" column the per-page tables don't, and this
 * survives that (and any future column reordering) by locating columns by
 * their header text each time a new table starts, rather than assuming a
 * fixed position.
 */
export function parseMasterCatalogue(filePath: string): ModuleCatalogue {
  const content = readFileSync(filePath, "utf-8");
  const lines = content.split(/\r?\n/);

  let inSection = false;
  let currentWorkflow: string | null = null;
  let currentHeaders: string[] | null = null;

  const testCases: CatalogueTestCase[] = [];

  lines.forEach((line, index) => {
    if (!inSection) {
      if (SECTION_START_PATTERN.test(line)) inSection = true;
      return;
    }
    if (SECTION_END_PATTERN.test(line) && !SUBSECTION_PATTERN.test(line)) {
      inSection = false;
      return;
    }

    const subsectionMatch = SUBSECTION_PATTERN.exec(line);
    if (subsectionMatch?.[1]) {
      const workflowMatch = WORKFLOW_IN_HEADING_PATTERN.exec(subsectionMatch[1]);
      currentWorkflow = workflowMatch?.[1]?.trim() ?? null;
      currentHeaders = null;
      return;
    }

    if (SEPARATOR_ROW_PATTERN.test(line)) return;

    if (!TABLE_ROW_PATTERN.test(line)) {
      currentHeaders = null;
      return;
    }

    const nextLine = lines[index + 1] ?? "";
    if (currentHeaders === null) {
      // A table row is a header row only if the next line is its separator.
      if (SEPARATOR_ROW_PATTERN.test(nextLine)) {
        currentHeaders = splitRow(line);
      }
      return;
    }

    const cells = splitRow(line);
    const idIndex = findColumnIndex(currentHeaders, "Test Case ID");
    const reqIndex = findColumnIndex(currentHeaders, "Requirement");
    const pageObjectIndex = findColumnIndex(currentHeaders, "Page Object");
    const workflowIndex = findColumnIndex(currentHeaders, "Workflow");
    const smokeIndex = findColumnIndex(currentHeaders, "Smoke");
    const regressionIndex = findColumnIndex(currentHeaders, "Regression");

    const testCaseId = idIndex >= 0 ? cells[idIndex] : undefined;
    if (!testCaseId) return;

    testCases.push({
      testCaseId,
      requirement: reqIndex >= 0 ? (cells[reqIndex] ?? "") : "",
      pageObject: pageObjectIndex >= 0 ? (cells[pageObjectIndex] ?? null) : null,
      workflow: (workflowIndex >= 0 ? cells[workflowIndex] : undefined) ?? currentWorkflow,
      smoke: smokeIndex >= 0 ? (cells[smokeIndex] ?? "").toUpperCase().startsWith("Y") : false,
      regression:
        regressionIndex >= 0 ? (cells[regressionIndex] ?? "").toUpperCase().startsWith("Y") : false,
    });
  });

  const workflows = [...new Set(testCases.map((tc) => tc.workflow).filter((w): w is string => Boolean(w)))];

  return { workflows, testCases };
}

/** Looks for MasterTestCatalogue.md inside a module's catalogueDir; returns null if the module has no structured catalogue. */
export function loadModuleCatalogue(limsTestingPath: string, catalogueDir: string): ModuleCatalogue | null {
  const filePath = join(limsTestingPath, catalogueDir, "MasterTestCatalogue.md");
  if (!existsSync(filePath)) return null;
  return parseMasterCatalogue(filePath);
}
