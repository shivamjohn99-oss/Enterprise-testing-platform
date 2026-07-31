import type { TestConfig } from "@enterprise-testing-portal/shared";

const TEST_CONFIG: TestConfig = {
  products: [
    {
      id: "lims",
      name: "LIMS",
      modules: [{ id: "patient-registration", name: "Patient Registration" }],
    },
  ],
  testTypes: ["Smoke", "Regression"],
  browsers: ["Chrome"],
  environments: ["UAT"],
};

export function getTestConfig(): TestConfig {
  return TEST_CONFIG;
}
