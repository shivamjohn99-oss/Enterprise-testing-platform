export type LocatorFailureClassification = "locator-failure" | "assertion-failure" | "stale-auth" | "other";
export type HealingApprovalStatus = "pending" | "approved" | "rejected" | "applied";

export interface CandidateLocator {
  selector: string;
  description: string;
  confidence: number;
}

export interface HealingReport {
  id: string;
  testRunId: string;
  testCaseId: string;
  originalLocator: string | null;
  targetFile: string | null;
  targetLocatorName: string | null;
  candidateLocators: CandidateLocator[];
  classification: LocatorFailureClassification;
  retryAttempted: boolean;
  retryResult: string | null;
  confidenceThresholdUsed: number;
  approvalStatus: HealingApprovalStatus;
  approvedBy: string | null;
  appliedAt: string | null;
  createdAt: string;
}
