import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import type { TestCaseInfo } from "./types.js";
import { toModuleSlug } from "./pageObjectParser.js";

// Captures the opening quote character and matches everything up to that
// SAME quote character reappearing — not just any of the three quote types.
// Titles are frequently single-quoted with embedded double quotes inside
// (e.g. `'Title defaults to "Mr." on fresh load'`), which a plain
// `[^'"` ]*` character class would truncate at the first embedded quote.
const DESCRIBE_PATTERN = /test\.describe(?:\.configure)?\s*\(\s*(['"`])((?:(?!\1).)*)\1/;
const TEST_PATTERN = /^\s*test(?:\.skip)?\s*\(\s*[`'"]/;
const TEST_TITLE_PATTERN = /test(?:\.skip)?\s*\(\s*(['"`])((?:(?!\1).)*)\1/;
// Segments can be alphanumeric (e.g. "PREG-A11Y-001") and there can be more
// than two of them (e.g. Laboratory's "LABCAT-SC-FUNC-001") — matches one or
// more dash-separated uppercase/alphanumeric segments followed by a final
// numeric segment. Verified this still matches every existing 2-segment ID
// shape as well as the newer 3-segment LABCAT-* shape.
const TEST_ID_PATTERN = /^([A-Z][A-Z0-9]*(?:-[A-Z][A-Z0-9]*)+-\d+)/;
const TAG_PATTERN = /@(\w+)/g;

/** Exported so other code reading test titles from a different source (e.g. Playwright's own JSON reporter output) can extract the same Test Case ID without duplicating this regex. */
export function extractTestCaseId(title: string): string | null {
  return TEST_ID_PATTERN.exec(title)?.[1] ?? null;
}

export function parseSpecFile(filePath: string, module: string): TestCaseInfo[] {
  const content = readFileSync(filePath, "utf-8");
  const lines = content.split(/\r?\n/);
  const testCases: TestCaseInfo[] = [];
  let currentDescribe: string | null = null;

  lines.forEach((line, index) => {
    const describeMatch = DESCRIBE_PATTERN.exec(line);
    if (describeMatch) {
      currentDescribe = describeMatch[2] ?? null;
      return;
    }

    if (!TEST_PATTERN.test(line)) return;

    const titleMatch = TEST_TITLE_PATTERN.exec(line);
    if (!titleMatch?.[2]) return;
    const title = titleMatch[2];

    const testId = extractTestCaseId(title);

    const tags = [...title.matchAll(TAG_PATTERN)].map((match) => match[1]).filter((tag): tag is string => Boolean(tag));

    testCases.push({
      module,
      testId,
      title,
      tags,
      describeGroup: currentDescribe,
      filePath,
      lineNumber: index + 1,
    });
  });

  return testCases;
}

export function parseAllSpecs(limsTestingPath: string): TestCaseInfo[] {
  const testsDir = join(limsTestingPath, "tests");
  const files = readdirSync(testsDir).filter(
    (name) => name.endsWith(".spec.js") && name !== "example.spec.js" && name !== "seed.spec.js",
  );

  return files.flatMap((fileName) => {
    const module = toModuleSlug(fileName.replace(/\.spec\.js$/, ""));
    return parseSpecFile(join(testsDir, fileName), module);
  });
}
