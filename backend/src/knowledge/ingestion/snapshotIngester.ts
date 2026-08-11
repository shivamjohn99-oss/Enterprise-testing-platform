import type { RepositorySnapshot } from "../../repository-analysis/types.js";
import type { NewKnowledgeEntry } from "../types.js";

export function ingestSnapshotKnowledge(snapshot: RepositorySnapshot): NewKnowledgeEntry[] {
  const entries: NewKnowledgeEntry[] = [];

  for (const pageObject of snapshot.pageObjects) {
    for (const locator of pageObject.locators) {
      entries.push({
        module: pageObject.module,
        category: "locator",
        title: locator.name,
        content: `${locator.selectorKind}: ${locator.selectorValue ?? "(dynamic factory function)"}`,
        sourceFile: pageObject.filePath,
        sourceType: "snapshot",
      });
    }
  }

  for (const testCase of snapshot.testCases) {
    entries.push({
      module: testCase.module,
      category: "test-case",
      title: testCase.testId ?? testCase.title,
      content: JSON.stringify({
        title: testCase.title,
        tags: testCase.tags,
        describeGroup: testCase.describeGroup,
        lineNumber: testCase.lineNumber,
      }),
      sourceFile: testCase.filePath,
      sourceType: "snapshot",
    });
  }

  for (const testData of snapshot.testData) {
    entries.push({
      module: testData.module,
      category: "test-data",
      title: `${testData.module} test data fixture`,
      content: JSON.stringify({
        fields: testData.fields,
        hasBoundaryValues: testData.hasBoundaryValues,
        hasSecurityPayloads: testData.hasSecurityPayloads,
      }),
      sourceFile: testData.filePath,
      sourceType: "snapshot",
    });
  }

  return entries;
}
