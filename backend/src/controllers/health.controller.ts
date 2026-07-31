import type { Request, Response } from "express";
import type { HealthStatus } from "@enterprise-testing-portal/shared";

export function getHealth(_req: Request, res: Response<HealthStatus>): void {
  res.json({
    status: "ok",
    service: "enterprise-testing-portal-backend",
    timestamp: new Date().toISOString(),
  });
}
