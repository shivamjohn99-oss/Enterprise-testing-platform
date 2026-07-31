export interface HealthStatus {
  status: "ok" | "error";
  service: string;
  timestamp: string;
}

export interface ModuleOption {
  id: string;
  name: string;
}

export interface ProductOption {
  id: string;
  name: string;
  modules: ModuleOption[];
}

export interface TestConfig {
  products: ProductOption[];
  testTypes: string[];
  browsers: string[];
  environments: string[];
}

export interface TestRunRequest {
  productId: string;
  moduleId: string;
  testTypes: string[];
  browser: string;
  environment: string;
}

export type TestRunStatus = "queued" | "running" | "passed" | "failed" | "error";

export interface TestRun {
  id: string;
  request: TestRunRequest;
  status: TestRunStatus;
  startedAt: string;
  finishedAt?: string;
  exitCode?: number;
}
