/**
 * The single module registry — replaces the 4 separately hand-maintained
 * whitelists that previously existed in testConfig.service.ts,
 * playwrightRunner.service.ts (MODULE_SPEC_MAP), and
 * markdownIngester.ts (MODULE_NAME_MAP). (workflowWalker.ts's WALKERS map
 * is intentionally NOT derived from this registry — it's a hand-scripted
 * live-browser demo tool for modules that aren't automated yet, a different
 * concern from "which real spec files make up this module.")
 *
 * This is the one place "which files constitute module X" is declared —
 * everything else about a module (test counts, tags, coverage, last run) is
 * discovered from those files at request time by moduleStatsService.ts, not
 * hardcoded here.
 */
export interface ModuleDefinition {
  id: string;
  name: string;
  productId: string;
  /** pages/*.page.js and tests/*.spec.js slugs (via pageObjectParser.toModuleSlug) that belong to this module. */
  workflowSlugs: string[];
  /** Relative to the LIMSTESTING root — a knowledge/test-design/<module>/ folder with a MasterTestCatalogue.md, if one exists. */
  catalogueDir?: string;
}

export const MODULE_DEFINITIONS: ModuleDefinition[] = [
  // Patient Registration is intentionally NOT its own standalone entry here
  // (2026-08-02, explicit user correction) — it's a workflow *inside* the
  // Laboratory module (see "laboratory" below, workflowSlugs), not a
  // separately manageable module. Old test_runs rows with
  // moduleId: "patient-registration" from before this change still display
  // correctly in Run History (RunHistoryPage.tsx falls back to the raw
  // moduleId string when it's not found in this registry) — nothing about
  // that historical data was changed or deleted, only removed from the set
  // of modules offered for new runs and Dashboard cards.
  {
    id: "employee-master",
    name: "Employee Master",
    productId: "lims",
    workflowSlugs: ["employee-master"],
  },
  {
    id: "field-boy-master",
    name: "Field Boy Master",
    productId: "lims",
    workflowSlugs: ["field-boy-master"],
  },
  {
    id: "laboratory",
    name: "Laboratory",
    productId: "lims",
    // 2026-08-05: the 6 per-page/cross-page spec files (sample-collection,
    // department-receive, result-entry, dispatch-lab-report,
    // send-sample-to-lab, laboratory-pipeline) were consolidated into one
    // tests/LaboratoryFunctional.spec.js covering all 87 LABCAT-*-FUNC cases
    // — the old slugs no longer resolve to any file (see
    // workflowFileResolver.ts's discovery-by-filename logic) and would be
    // silently dropped if left here.
    workflowSlugs: ["patient-registration", "laboratory-functional"],
    catalogueDir: "knowledge/test-design/laboratory",
  },
];

export function listModuleDefinitions(): ModuleDefinition[] {
  return MODULE_DEFINITIONS;
}

export function getModuleDefinition(moduleId: string): ModuleDefinition | undefined {
  return MODULE_DEFINITIONS.find((module) => module.id === moduleId);
}
