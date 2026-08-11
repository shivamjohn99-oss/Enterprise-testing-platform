/// <reference lib="dom" />
// The reference above brings in DOM lib types (document, HTMLElement) for
// the page.evaluate() callback below, which runs in the browser, not Node —
// scoped to this file only, the backend's tsconfig otherwise has no DOM lib.
import { chromium, type Browser, type BrowserContext, type Page } from "playwright";
import { join } from "node:path";
import { config } from "../config/env.js";

export interface InteractiveElement {
  role: string;
  name: string;
  tag: string;
}

export interface PageCapture {
  url: string;
  title: string;
  ariaSnapshot: string;
  interactiveElements: InteractiveElement[];
  screenshotBase64: string;
  capturedAt: string;
}

export class DomExplorerError extends Error {
  constructor(
    message: string,
    public readonly statusCode: number,
  ) {
    super(message);
  }
}

let sharedBrowser: Browser | null = null;

async function getBrowser(): Promise<Browser> {
  sharedBrowser ??= await chromium.launch({ headless: true });
  return sharedBrowser;
}

/**
 * One authenticated browser session, reusing LIMSTESTING's own
 * auth/.auth-state.json — the same asset agents/playwrightRunner.service.ts
 * already depends on for CLI-driven runs. Shared between Step 7 (workflow
 * discovery) and Step 9 (healing), per the roadmap's folder-ownership plan.
 */
export class DomExplorerSession {
  private constructor(
    private readonly context: BrowserContext,
    readonly page: Page,
  ) {}

  static async open(): Promise<DomExplorerSession> {
    if (!config.limsTestingProjectPath) {
      throw new DomExplorerError("LIMS_TESTING_PROJECT_PATH is not configured on the backend.", 500);
    }
    const browser = await getBrowser();
    const storageStatePath = join(config.limsTestingProjectPath, "auth", ".auth-state.json");
    const context = await browser.newContext({ storageState: storageStatePath });
    const page = await context.newPage();
    return new DomExplorerSession(context, page);
  }

  async capture(url?: string): Promise<PageCapture> {
    if (url) {
      await this.page.goto(url, { waitUntil: "networkidle", timeout: 30000 });
      await this.page.waitForTimeout(1000);
    }

    const ariaSnapshot = await this.page.locator("body").ariaSnapshot();
    const interactiveElements = await this.page.evaluate(() => {
      const elements = Array.from(document.querySelectorAll("button, a, input, select, [role]"));
      return elements.slice(0, 200).map((element) => ({
        role: element.getAttribute("role") ?? element.tagName.toLowerCase(),
        name: (element.getAttribute("aria-label") ?? (element as HTMLElement).innerText ?? "").slice(0, 80),
        tag: element.tagName.toLowerCase(),
      }));
    });
    const screenshotBuffer = await this.page.screenshot();

    return {
      url: this.page.url(),
      title: await this.page.title(),
      ariaSnapshot,
      interactiveElements,
      screenshotBase64: screenshotBuffer.toString("base64"),
      capturedAt: new Date().toISOString(),
    };
  }

  /**
   * Defense-in-depth against ever clicking a final-submit control during a
   * non-destructive walk (see plans/DECISIONS.md — "hard block, not just a
   * convention"). Callers are expected to never define a step that submits;
   * this throws instead of silently proceeding if one ever does.
   */
  assertSafeToClick(locatorName: string): void {
    if (/submit|^save$|savedata/i.test(locatorName)) {
      throw new DomExplorerError(
        `Refusing to click "${locatorName}" during a non-destructive walk — matches a submit/save pattern.`,
        400,
      );
    }
  }

  async close(): Promise<void> {
    await this.context.close();
  }
}
