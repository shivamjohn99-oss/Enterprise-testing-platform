import { db } from "./db.js";

export function getStoredThreshold(): number | null {
  const row = db.prepare(`SELECT confidence_threshold FROM healing_config WHERE id = 1`).get() as unknown as
    | { confidence_threshold: number }
    | undefined;
  return row?.confidence_threshold ?? null;
}

export function setStoredThreshold(value: number): void {
  db.prepare(
    `INSERT INTO healing_config (id, confidence_threshold) VALUES (1, ?)
     ON CONFLICT(id) DO UPDATE SET confidence_threshold = excluded.confidence_threshold`,
  ).run(value);
}
