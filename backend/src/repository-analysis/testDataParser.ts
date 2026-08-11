import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import type { TestDataFieldSummary, TestDataSummary } from "./types.js";
import { toModuleSlug } from "./pageObjectParser.js";

function describeField(key: string, value: unknown): TestDataFieldSummary {
  if (Array.isArray(value)) {
    return { key, type: "array", itemCount: value.length };
  }
  if (value !== null && typeof value === "object") {
    return { key, type: "object", itemCount: Object.keys(value).length };
  }
  return { key, type: typeof value };
}

export function parseTestDataFile(filePath: string, module: string): TestDataSummary {
  const content = readFileSync(filePath, "utf-8");
  const data = JSON.parse(content) as Record<string, unknown>;

  const fields = Object.entries(data).map(([key, value]) => describeField(key, value));

  return {
    module,
    filePath,
    fields,
    hasBoundaryValues: Object.prototype.hasOwnProperty.call(data, "boundary"),
    hasSecurityPayloads: Object.prototype.hasOwnProperty.call(data, "security"),
  };
}

export function parseAllTestData(limsTestingPath: string): TestDataSummary[] {
  const testDataDir = join(limsTestingPath, "test-data");
  const files = readdirSync(testDataDir).filter((name) => name.endsWith(".json"));

  return files.map((fileName) => {
    const module = toModuleSlug(fileName.replace(/\.json$/, ""));
    return parseTestDataFile(join(testDataDir, fileName), module);
  });
}
