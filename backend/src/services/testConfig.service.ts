import type { TestConfig } from "@enterprise-testing-portal/shared";
import { listModuleDefinitions } from "../modules/moduleDefinitions.js";

/**
 * products/modules are derived from the single module registry
 * (modules/moduleDefinitions.ts) instead of being duplicated here — see
 * that file's header comment for why. testTypes/reportTypes/browsers/
 * environments remain a small, genuinely fixed option list (there's no file
 * on disk to discover "which environments exist" from).
 */
function buildProducts(): TestConfig["products"] {
  const byProduct = new Map<string, TestConfig["products"][number]>();
  for (const module of listModuleDefinitions()) {
    if (!byProduct.has(module.productId)) {
      byProduct.set(module.productId, {
        id: module.productId,
        name: module.productId.toUpperCase(),
        modules: [],
      });
    }
    byProduct.get(module.productId)!.modules.push({ id: module.id, name: module.name });
  }
  return [...byProduct.values()];
}

export function getTestConfig(): TestConfig {
  return {
    products: buildProducts(),
    testTypes: ["Functional", "Smoke", "Regression"],
    reportTypes: ["Allure", "Excel"],
    browsers: ["Chrome"],
    environments: ["UAT"],
    executionModes: ["Headed", "Headless"],
    workerOptions: ["1", "2", "4", "6", "8", "Auto"],
    retryOptions: [0, 1, 2, 3],
  };
}
