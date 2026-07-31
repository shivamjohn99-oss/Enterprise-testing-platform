import type { Request, Response } from "express";
import type { TestConfig } from "@enterprise-testing-portal/shared";
import { getTestConfig } from "../services/testConfig.service.js";

export function getTestConfigHandler(_req: Request, res: Response<TestConfig>): void {
  res.json(getTestConfig());
}
