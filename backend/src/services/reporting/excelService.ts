import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import ExcelJS from "exceljs";
import type { TestRunResult } from "@enterprise-testing-portal/shared";

export interface CatalogueLookupEntry {
  workflow: string | null;
  smoke: boolean;
  regression: boolean;
}

export interface ExcelReportInput {
  moduleName: string;
  browser: string;
  environment: string;
  startedAt: string;
  results: Omit<TestRunResult, "id" | "runId">[];
  catalogueLookup: Map<string, CatalogueLookupEntry>;
  allureReportUrl?: string;
  outputPath: string;
}

const COLUMNS = [
  { header: "Test Case ID", key: "testCaseId", width: 22 },
  { header: "Module", key: "module", width: 16 },
  { header: "Workflow", key: "workflow", width: 26 },
  { header: "Test Name", key: "testName", width: 50 },
  { header: "Test Type", key: "testType", width: 20 },
  { header: "Smoke (Y/N)", key: "smoke", width: 12 },
  { header: "Regression (Y/N)", key: "regression", width: 16 },
  { header: "Status", key: "status", width: 12 },
  { header: "Duration", key: "duration", width: 12 },
  { header: "Browser", key: "browser", width: 12 },
  { header: "Environment", key: "environment", width: 14 },
  { header: "Execution Time", key: "executionTime", width: 22 },
  { header: "Error Summary", key: "errorSummary", width: 40 },
  { header: "Failure Reason", key: "failureReason", width: 60 },
  { header: "Screenshot Path", key: "screenshotPath", width: 40 },
  { header: "Allure Report Link", key: "allureLink", width: 40 },
];

function classifyTestType(entry: CatalogueLookupEntry | undefined): string {
  if (!entry) return "Functional";
  const labels: string[] = [];
  if (entry.smoke) labels.push("Smoke");
  if (entry.regression) labels.push("Regression");
  return labels.length > 0 ? labels.join(", ") : "Functional";
}

function firstLine(text: string, maxLength = 150): string {
  const line = text.split(/\r?\n/, 1)[0] ?? text;
  return line.length > maxLength ? `${line.slice(0, maxLength)}…` : line;
}

/**
 * Builds the enterprise-friendly Excel report (readable by QA Leads,
 * Managers, and Clients — plain columns, no raw JSON/log dumps) for one
 * test run and writes it to outputPath. Returns the path written.
 */
export async function generateExcelReport(input: ExcelReportInput): Promise<string> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "Enterprise Testing Platform";
  workbook.created = new Date();

  const sheet = workbook.addWorksheet("Test Results", {
    views: [{ state: "frozen", ySplit: 1 }],
  });
  sheet.columns = COLUMNS;
  sheet.getRow(1).font = { bold: true };
  sheet.getRow(1).alignment = { vertical: "middle" };

  for (const result of input.results) {
    const catalogueEntry = result.testCaseId ? input.catalogueLookup.get(result.testCaseId) : undefined;
    const isFailed = result.status === "failed" || result.status === "timedOut" || result.status === "interrupted";

    sheet.addRow({
      testCaseId: result.testCaseId ?? "—",
      module: input.moduleName,
      workflow: catalogueEntry?.workflow ?? "—",
      testName: result.title,
      testType: classifyTestType(catalogueEntry),
      smoke: catalogueEntry?.smoke ? "Y" : "N",
      regression: catalogueEntry?.regression ? "Y" : "N",
      status: result.status,
      duration: `${(result.durationMs / 1000).toFixed(1)}s`,
      browser: input.browser,
      environment: input.environment,
      executionTime: input.startedAt,
      errorSummary: result.errorMessage ? firstLine(result.errorMessage) : "",
      failureReason: isFailed ? (result.errorMessage ?? "") : "",
      screenshotPath: isFailed ? (result.screenshotPath ?? "") : "",
      allureLink: input.allureReportUrl ?? "",
    });
  }

  // Color the Status column so a QA Lead can scan pass/fail at a glance
  // without opening the log — the one visual affordance beyond plain text.
  sheet.eachRow((row, rowNumber) => {
    if (rowNumber === 1) return;
    const statusCell = row.getCell("status");
    if (statusCell.value === "passed") {
      statusCell.font = { color: { argb: "FF2E7D32" }, bold: true };
    } else if (statusCell.value) {
      statusCell.font = { color: { argb: "FFC62828" }, bold: true };
    }
  });

  mkdirSync(dirname(input.outputPath), { recursive: true });
  await workbook.xlsx.writeFile(input.outputPath);
  return input.outputPath;
}
