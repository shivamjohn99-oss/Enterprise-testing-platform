import type { RepositorySnapshot } from "../repository-analysis/types.js";
import { db } from "./db.js";

interface RepositorySnapshotRow {
  id: string;
  created_at: string;
  source_path: string;
  payload: string;
}

function rowToSnapshot(row: RepositorySnapshotRow): RepositorySnapshot {
  return JSON.parse(row.payload) as RepositorySnapshot;
}

export function insertSnapshot(snapshot: RepositorySnapshot): void {
  db.prepare(
    `INSERT INTO repository_snapshots (id, created_at, source_path, payload) VALUES (?, ?, ?, ?)`,
  ).run(snapshot.id, snapshot.createdAt, snapshot.sourcePath, JSON.stringify(snapshot));
}

export function getSnapshot(id: string): RepositorySnapshot | undefined {
  const row = db.prepare(`SELECT * FROM repository_snapshots WHERE id = ?`).get(id) as unknown as
    | RepositorySnapshotRow
    | undefined;
  return row ? rowToSnapshot(row) : undefined;
}

export function getLatestSnapshot(): RepositorySnapshot | undefined {
  const row = db
    .prepare(`SELECT * FROM repository_snapshots ORDER BY created_at DESC LIMIT 1`)
    .get() as unknown as RepositorySnapshotRow | undefined;
  return row ? rowToSnapshot(row) : undefined;
}
