import { globSync, readFileSync } from "node:fs";
import { basename, join } from "node:path";
import type { NewKnowledgeEntry } from "../types.js";
import { listModuleDefinitions } from "../../modules/moduleDefinitions.js";

// Historical/alternate markdown filename prefixes that don't match any
// workflowSlug's derived PascalCase form — genuinely not discoverable from
// the module registry (they're naming quirks in specific files, not a
// module concept), so kept here explicitly rather than forced into
// moduleDefinitions.ts. Found live during Step 7 verification:
// PatientJourney.md's module inference silently returned null, breaking the
// workflow comparison feature entirely. See plans/LEARNINGS.md.
const MODULE_NAME_ALIASES: Record<string, string> = {
  EmployeeDetails: "employee-master",
  PatientJourney: "patient-registration",
};

function slugToPascalCase(slug: string): string {
  return slug
    .split("-")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join("");
}

/**
 * Derived from the single module registry (modules/moduleDefinitions.ts)
 * instead of a hand-maintained duplicate list. Maps to the workflow's own
 * slug (e.g. "patient-registration"), not a higher-level module grouping
 * id — a workflow can belong to more than one grouping (Patient
 * Registration belongs to both its own module and "laboratory"), but a
 * knowledge doc's content is unambiguously about the workflow itself.
 */
function buildModuleNameMap(): Record<string, string> {
  const map: Record<string, string> = { ...MODULE_NAME_ALIASES };
  for (const module of listModuleDefinitions()) {
    for (const slug of module.workflowSlugs) {
      map[slugToPascalCase(slug)] = slug;
      map[slug] = slug;
    }
  }
  return map;
}

const MODULE_NAME_MAP: Record<string, string> = buildModuleNameMap();

/**
 * These globs and their categories mirror the real folder/file layout in
 * LIMSTESTING (knowledge/<topic>/*.md, docs/<Module>-BugReport.md etc.) as
 * observed directly in that repo — not the implementation-plan doc's
 * illustrative category list, which doesn't match the real folder names.
 */
const KNOWLEDGE_SOURCES: { glob: string; category: string }[] = [
  { glob: "knowledge/business-rules/*.md", category: "business-rule" },
  { glob: "knowledge/api/*.md", category: "api" },
  { glob: "knowledge/validation/*.md", category: "validation" },
  { glob: "knowledge/workflow/*.md", category: "workflow" },
  { glob: "knowledge/automation/*.md", category: "automation" },
  { glob: "knowledge/module/*.md", category: "module-overview" },
  { glob: "docs/*BugReport.md", category: "defect" },
  { glob: "docs/*DefectReport.md", category: "defect" },
  { glob: "docs/*TestCases.md", category: "test-documentation" },
  { glob: "docs/*TestPlan.md", category: "test-documentation" },
];

function inferModule(fileName: string): string | null {
  for (const [needle, slug] of Object.entries(MODULE_NAME_MAP)) {
    if (fileName.includes(needle)) return slug;
  }
  return null;
}

function splitIntoSections(
  content: string,
  fallbackTitle: string,
): { title: string; content: string }[] {
  const headerPattern = /^##\s+(.+)$/gm;
  const matches = [...content.matchAll(headerPattern)];
  if (matches.length === 0) {
    return [{ title: fallbackTitle, content }];
  }

  const sections: { title: string; content: string }[] = [];
  matches.forEach((match, index) => {
    if (match.index === undefined) return;
    const title = match[1] ?? fallbackTitle;
    const start = match.index + match[0].length;
    const end = matches[index + 1]?.index ?? content.length;
    sections.push({ title, content: content.slice(start, end).trim() });
  });
  return sections;
}

const BUG_ID_PATTERN = /^BUG-[A-Z0-9]+-\d+/;

/**
 * A *BugReport.md file's `## ` sections aren't all individual defects — e.g.
 * "Confirmed working (not bugs...)" and "Not yet tested..." are running
 * commentary, not a defect a Bug Analysis fast-path match should ever be
 * able to hit. Only a section whose title actually starts with a bug id
 * (BUG-PREG-008, etc.) is categorized as "defect"; everything else in that
 * file becomes "defect-summary" — still ingested and retrievable, just not
 * confusable with a real, individually-actionable defect. See
 * plans/DECISIONS.md and plans/LEARNINGS.md.
 */
function resolveSectionCategory(baseCategory: string, sectionTitle: string): string {
  if (baseCategory !== "defect") return baseCategory;
  return BUG_ID_PATTERN.test(sectionTitle) ? "defect" : "defect-summary";
}

function ingestFile(filePath: string, category: string): NewKnowledgeEntry[] {
  const content = readFileSync(filePath, "utf-8");
  const fileBase = basename(filePath, ".md");
  const module = inferModule(fileBase);
  const sections = splitIntoSections(content, fileBase);

  return sections.map((section) => ({
    module,
    category: resolveSectionCategory(category, section.title),
    title: section.title,
    content: section.content,
    sourceFile: filePath,
    sourceType: "markdown" as const,
  }));
}

export function ingestMarkdownKnowledge(limsTestingPath: string): NewKnowledgeEntry[] {
  const entries: NewKnowledgeEntry[] = [];
  const seenFiles = new Set<string>();

  for (const { glob, category } of KNOWLEDGE_SOURCES) {
    const files = globSync(glob, { cwd: limsTestingPath });
    for (const relativeFile of files) {
      const filePath = join(limsTestingPath, relativeFile);
      if (seenFiles.has(filePath)) continue;
      seenFiles.add(filePath);
      entries.push(...ingestFile(filePath, category));
    }
  }

  return entries;
}
