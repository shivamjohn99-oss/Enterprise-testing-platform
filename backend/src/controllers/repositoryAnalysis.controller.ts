import type { Request, Response } from "express";
import type { RepositorySnapshot } from "../repository-analysis/types.js";
import { buildRepositorySnapshot } from "../repository-analysis/snapshotBuilder.js";
import {
  getLatestSnapshot,
  getSnapshot,
  insertSnapshot,
} from "../database/repositorySnapshotsRepository.js";
import { config } from "../config/env.js";

export function postSnapshot(_req: Request, res: Response<RepositorySnapshot | { error: string }>): void {
  if (!config.limsTestingProjectPath) {
    res.status(500).json({ error: "LIMS_TESTING_PROJECT_PATH is not configured on the backend." });
    return;
  }

  const snapshot = buildRepositorySnapshot(config.limsTestingProjectPath);
  insertSnapshot(snapshot);
  res.status(201).json(snapshot);
}

export function getLatest(_req: Request, res: Response<RepositorySnapshot | { error: string }>): void {
  const snapshot = getLatestSnapshot();
  if (!snapshot) {
    res.status(404).json({ error: "No repository snapshot has been created yet." });
    return;
  }
  res.json(snapshot);
}

export function getSnapshotById(req: Request, res: Response<RepositorySnapshot | { error: string }>): void {
  const { id } = req.params;
  if (typeof id !== "string") {
    res.status(400).json({ error: "Missing snapshot id." });
    return;
  }
  const snapshot = getSnapshot(id);
  if (!snapshot) {
    res.status(404).json({ error: `Unknown repository snapshot: ${id}` });
    return;
  }
  res.json(snapshot);
}
