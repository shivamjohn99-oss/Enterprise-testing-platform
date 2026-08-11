import { readdirSync } from "node:fs";
import { join } from "node:path";
import { toModuleSlug } from "../repository-analysis/pageObjectParser.js";

/**
 * Discovers real tests/*.spec.js filenames and maps each to its slug (via
 * the same toModuleSlug convention repository-analysis already uses), then
 * resolves a module's workflowSlugs to real, on-disk spec file paths.
 * Nothing here is a hardcoded filename — a slug with no matching file on
 * disk is silently dropped (not fabricated as a path that doesn't exist).
 */
function discoverSpecFilesBySlug(limsTestingPath: string): Map<string, string> {
  const testsDir = join(limsTestingPath, "tests");
  const files = readdirSync(testsDir).filter(
    (name) =>
      name.endsWith(".spec.js") &&
      name !== "example.spec.js" &&
      name !== "seed.spec.js" &&
      !name.startsWith("_"),
  );
  return new Map(files.map((file) => [toModuleSlug(file.replace(/\.spec\.js$/, "")), file]));
}

/**
 * Returns real spec file paths (relative to limsTestingPath, e.g.
 * "tests/SampleCollection.spec.js") for the given slugs, in slug order.
 * Always forward-slash-joined, even on Windows — these paths are handed to
 * the Playwright CLI as bare positional arguments, which it treats as
 * regex filters against the file path, not literal filesystem paths;
 * node:path's `join()` would emit backslashes on Windows, and a backslash
 * in a regex is an escape character, silently producing "No tests found."
 * (confirmed live during verification of this feature).
 */
export function resolveSpecFilesForSlugs(limsTestingPath: string, slugs: string[]): string[] {
  const bySlug = discoverSpecFilesBySlug(limsTestingPath);
  return slugs
    .map((slug) => bySlug.get(slug))
    .filter((file): file is string => Boolean(file))
    .map((file) => `tests/${file}`);
}
