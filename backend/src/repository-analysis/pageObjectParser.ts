import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import type { LocatorInfo, PageObjectInfo, SelectorKind } from "./types.js";

const ASSIGNMENT_PATTERN = /^\s*this\.(\w+)\s*=\s*(.+?);\s*$/;
const LOCATOR_METHOD_PATTERN =
  /\.(getByLabel|getByRole|getByText|getByTestId|locator)\s*\(/;
const STRING_LITERAL_PATTERN = /['"`]([^'"`]*)['"`]/;
const ARROW_FUNCTION_PATTERN = /^\([^)]*\)\s*=>/;
// Matches both `this.url = '...'` (constructor assignment) and the ES2022
// class-field form `url = '...'` declared directly in the class body —
// PatientRegistration.page.js uses the latter, confirmed live during Step 7
// verification (see plans/LEARNINGS.md).
const ENTRY_URL_PATTERN = /^\s*(?:this\.)?url\s*=\s*['"`]([^'"`]*)['"`]\s*;\s*$/;

/** PatientRegistration -> patient-registration, matching MODULE_SPEC_MAP's convention. */
export function toModuleSlug(pascalCaseName: string): string {
  return pascalCaseName
    .replace(/([a-z0-9])([A-Z])/g, "$1-$2")
    .toLowerCase();
}

export function parseLocatorLine(line: string): LocatorInfo | null {
  const assignmentMatch = ASSIGNMENT_PATTERN.exec(line);
  if (!assignmentMatch) return null;

  const [, name, rhs] = assignmentMatch;
  if (!name || !rhs) return null;

  if (ARROW_FUNCTION_PATTERN.test(rhs)) {
    return { name, selectorKind: "dynamic-factory", selectorValue: null };
  }

  const methodMatch = LOCATOR_METHOD_PATTERN.exec(rhs);
  if (!methodMatch) return null;

  const selectorKind = methodMatch[1] as SelectorKind;
  const literalMatch = STRING_LITERAL_PATTERN.exec(rhs);
  const selectorValue = literalMatch ? (literalMatch[1] ?? null) : null;

  return { name, selectorKind, selectorValue };
}

export function parsePageObjectFile(filePath: string, module: string): PageObjectInfo {
  const content = readFileSync(filePath, "utf-8");
  const locators: LocatorInfo[] = [];
  let entryUrl: string | null = null;

  for (const line of content.split(/\r?\n/)) {
    const urlMatch = ENTRY_URL_PATTERN.exec(line);
    if (urlMatch?.[1] !== undefined) {
      entryUrl = urlMatch[1];
      continue;
    }
    const locator = parseLocatorLine(line);
    if (locator) locators.push(locator);
  }

  return { module, filePath, entryUrl, locators };
}

export function parseAllPageObjects(limsTestingPath: string): PageObjectInfo[] {
  const pagesDir = join(limsTestingPath, "pages");
  const files = readdirSync(pagesDir).filter((name) => name.endsWith(".page.js"));

  return files.map((fileName) => {
    const module = toModuleSlug(fileName.replace(/\.page\.js$/, ""));
    return parsePageObjectFile(join(pagesDir, fileName), module);
  });
}
