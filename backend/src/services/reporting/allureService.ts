import { spawn } from "node:child_process";
import { writeFileSync } from "node:fs";
import { join } from "node:path";

export interface AllureGenerationResult {
  success: boolean;
  /** Relative to LIMSTESTING root, e.g. "allure-report/<runId>" — only set when success is true. */
  reportDir?: string;
  error?: string;
}

/**
 * Allure's own idiomatic mechanism for suite-level Browser/Environment info
 * shown in the report's "Environment" tab — a key=value file dropped into
 * allure-results/ before generation, rather than a per-test label (which
 * would repeat the same two values on every single test).
 */
function writeEnvironmentProperties(limsTestingPath: string, browser: string, environment: string): void {
  const content = [`Browser=${browser}`, `Environment=${environment}`].join("\n");
  writeFileSync(join(limsTestingPath, "allure-results", "environment.properties"), content, "utf-8");
}

function runAllureGenerate(limsTestingPath: string, reportDir: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn(
      "npx",
      ["allure", "generate", "allure-results", "--clean", "-o", reportDir],
      { cwd: limsTestingPath, shell: process.platform === "win32" },
    );
    let stderr = "";
    child.stderr.on("data", (chunk: Buffer) => {
      stderr += chunk.toString();
    });
    child.on("error", reject);
    child.on("close", (code) => {
      if (code === 0) resolve();
      else reject(new Error(stderr.trim() || `allure generate exited with code ${code}`));
    });
  });
}

/**
 * Generates a static Allure HTML report for one run. Requires a Java
 * runtime on PATH (allure-commandline is a JVM tool under the hood) — this
 * environment does not have one installed today, so generation is expected
 * to fail here until Java is added; that failure is caught and reported
 * back as a normal, non-throwing result rather than crashing the run. The
 * raw allure-results/*.json data (produced by the allure-playwright
 * reporter during the test run itself, no Java required) still exists
 * either way.
 */
export async function generateAllureReport(
  limsTestingPath: string,
  runId: string,
  browser: string,
  environment: string,
): Promise<AllureGenerationResult> {
  try {
    writeEnvironmentProperties(limsTestingPath, browser, environment);
  } catch (err) {
    return { success: false, error: `Could not write environment.properties: ${(err as Error).message}` };
  }

  const reportDir = join("allure-report", runId);
  try {
    await runAllureGenerate(limsTestingPath, reportDir);
    return { success: true, reportDir };
  } catch (err) {
    return { success: false, error: (err as Error).message };
  }
}
