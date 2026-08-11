import { randomUUID } from "node:crypto";
import { DomExplorerSession, DomExplorerError, type PageCapture } from "../healing/domExplorer.js";
import { getLatestSnapshot } from "../database/repositorySnapshotsRepository.js";
import { config } from "../config/env.js";
import type { WorkflowMap, WorkflowStep } from "./types.js";

export class WorkflowDiscoveryError extends Error {
  constructor(
    message: string,
    public readonly statusCode: number,
  ) {
    super(message);
  }
}

function resolveEntryPath(module: string): string {
  const snapshot = getLatestSnapshot();
  const pageObject = snapshot?.pageObjects.find((page) => page.module === module);
  return pageObject?.entryUrl ?? "/";
}

/**
 * The Patient Registration walk: everything currently, genuinely reachable
 * in the live app without ever selecting a RateType option (which crashes
 * per BUG-PREG-008 — see LIMSTESTING's docs/PatientRegistration-BugReport.md).
 * The RateType dropdown is opened and observed (mirroring the page object's
 * own getRateTypeOptions() pattern: click, read, Escape) but never clicked
 * into, so this walk never triggers that crash. Non-destructive throughout
 * — no Submit is ever clicked.
 */
async function walkPatientRegistration(session: DomExplorerSession, entryPath: string): Promise<WorkflowStep[]> {
  const steps: WorkflowStep[] = [];
  const page = session.page;
  const baseUrl = config.limsTestingBaseUrl;

  const record = async (label: string, capture: PageCapture): Promise<void> => {
    steps.push({ label, capture });
  };

  await record("1. Registration Details — initial load", await session.capture(`${baseUrl}${entryPath}`));

  await page.getByLabel("Title", { exact: true }).selectOption({ label: "Mrs." });
  await record("2. Title selected (Mrs.) — Gender auto-sets/locks per business rule 1", await session.capture());

  await page.getByLabel("First Name").fill("WorkflowDiscovery QA");
  await page.getByLabel("Mobile Number").fill("9999999998");
  await record("3. Core demographics filled", await session.capture());

  await page.getByLabel("DOB", { exact: true }).fill("1990-01-01");
  await record("4. DOB filled — Age fields auto-compute per business rule 3", await session.capture());

  session.assertSafeToClick("oldPatientButton");
  await page.getByRole("button", { name: "Old Patient" }).click();
  await record("5. Old Patient Search dialog opened (side-flow)", await session.capture());

  session.assertSafeToClick("oldPatientCloseButton");
  await page.getByRole("dialog", { name: "Old Patient Search" }).getByRole("button", { name: "Close" }).click();
  await record("6. Old Patient Search dialog closed", await session.capture());

  session.assertSafeToClick("centreSwitcherControl");
  const centreControl = page.locator("#CentreID");
  await centreControl.click();
  await page.waitForTimeout(400);
  const centreOption = page.locator(".form-control__option", { hasText: "Pacific Okhla" }).first();
  if ((await centreOption.count()) > 0) {
    await centreOption.click();
  } else {
    await page.keyboard.press("Escape");
  }
  await record("7. Centre actively re-selected — unlocks RateType options per business rule 2", await session.capture());

  session.assertSafeToClick("rateTypeControl (open-only, mirrors the page object's own getRateTypeOptions helper)");
  const rateTypeControl = page.locator("div#RateID .ufs-control");
  await rateTypeControl.click();
  await page.waitForTimeout(400);
  await record(
    "8. RateType dropdown opened and observed only — selecting an option is currently blocked by BUG-PREG-008 and was not exercised",
    await session.capture(),
  );
  await page.keyboard.press("Escape");

  return steps;
}

const WALKERS: Record<string, (session: DomExplorerSession, entryPath: string) => Promise<WorkflowStep[]>> = {
  "patient-registration": walkPatientRegistration,
};

export async function walkModule(module: string): Promise<WorkflowMap> {
  const walker = WALKERS[module];
  if (!walker) {
    throw new WorkflowDiscoveryError(
      `No workflow walker defined for module "${module}". Only patient-registration is implemented (Step 7's Definition of Done requires only that module).`,
      400,
    );
  }

  const entryPath = resolveEntryPath(module);
  const session = await DomExplorerSession.open();
  try {
    const steps = await walker(session, entryPath);
    return { id: randomUUID(), module, entryPoint: entryPath, steps, capturedAt: new Date().toISOString() };
  } catch (err) {
    if (err instanceof DomExplorerError) throw new WorkflowDiscoveryError(err.message, err.statusCode);
    throw err;
  } finally {
    await session.close();
  }
}
