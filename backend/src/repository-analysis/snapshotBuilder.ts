import { randomUUID } from "node:crypto";
import type { RepositorySnapshot } from "./types.js";
import { parseAllPageObjects } from "./pageObjectParser.js";
import { parseAllSpecs } from "./specParser.js";
import { parseAllTestData } from "./testDataParser.js";

export function buildRepositorySnapshot(limsTestingPath: string): RepositorySnapshot {
  return {
    id: randomUUID(),
    createdAt: new Date().toISOString(),
    sourcePath: limsTestingPath,
    pageObjects: parseAllPageObjects(limsTestingPath),
    testCases: parseAllSpecs(limsTestingPath),
    testData: parseAllTestData(limsTestingPath),
  };
}
