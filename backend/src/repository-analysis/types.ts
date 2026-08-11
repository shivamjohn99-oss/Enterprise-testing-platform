export type SelectorKind =
  | "getByLabel"
  | "getByRole"
  | "getByText"
  | "getByTestId"
  | "locator"
  | "dynamic-factory";

export interface LocatorInfo {
  name: string;
  selectorKind: SelectorKind;
  selectorValue: string | null;
}

export interface PageObjectInfo {
  module: string;
  filePath: string;
  entryUrl: string | null;
  locators: LocatorInfo[];
}

export interface TestCaseInfo {
  module: string;
  testId: string | null;
  title: string;
  tags: string[];
  describeGroup: string | null;
  filePath: string;
  lineNumber: number;
}

export interface TestDataFieldSummary {
  key: string;
  type: string;
  itemCount?: number;
}

export interface TestDataSummary {
  module: string;
  filePath: string;
  fields: TestDataFieldSummary[];
  hasBoundaryValues: boolean;
  hasSecurityPayloads: boolean;
}

export interface RepositorySnapshot {
  id: string;
  createdAt: string;
  sourcePath: string;
  pageObjects: PageObjectInfo[];
  testCases: TestCaseInfo[];
  testData: TestDataSummary[];
}
