import type { KnowledgeEntry } from "../knowledge/types.js";
import { db } from "./db.js";

interface KnowledgeEntryRow {
  id: string;
  module: string | null;
  category: string;
  title: string;
  content: string;
  source_file: string;
  source_type: string;
  ingested_at: string;
}

function rowToEntry(row: KnowledgeEntryRow): KnowledgeEntry {
  return {
    id: row.id,
    module: row.module,
    category: row.category,
    title: row.title,
    content: row.content,
    sourceFile: row.source_file,
    sourceType: row.source_type as KnowledgeEntry["sourceType"],
    ingestedAt: row.ingested_at,
  };
}

/**
 * A full replace (not a per-source diff) on every ingestion run. Simpler
 * than tracking per-source deletion, and fully satisfies "re-ingestion
 * doesn't duplicate entries" — see plans/DECISIONS.md.
 */
export function replaceAllEntries(entries: KnowledgeEntry[]): void {
  db.exec("DELETE FROM knowledge_entries");
  const insert = db.prepare(
    `INSERT INTO knowledge_entries (id, module, category, title, content, source_file, source_type, ingested_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
  );
  for (const entry of entries) {
    insert.run(
      entry.id,
      entry.module,
      entry.category,
      entry.title,
      entry.content,
      entry.sourceFile,
      entry.sourceType,
      entry.ingestedAt,
    );
  }
}

/**
 * Additive, unlike replaceAllEntries — for entries produced outside the
 * ingestion pipeline (Step 7's workflow-discovery runs). Note a later
 * `POST /api/knowledge/ingest` still wipes the whole table, discovered
 * entries included; re-running discovery is how they come back. Same
 * "full rebuild is simple enough" tradeoff already accepted for
 * markdown/snapshot ingestion. See plans/DECISIONS.md.
 */
export function insertEntries(entries: KnowledgeEntry[]): void {
  const insert = db.prepare(
    `INSERT INTO knowledge_entries (id, module, category, title, content, source_file, source_type, ingested_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
  );
  for (const entry of entries) {
    insert.run(
      entry.id,
      entry.module,
      entry.category,
      entry.title,
      entry.content,
      entry.sourceFile,
      entry.sourceType,
      entry.ingestedAt,
    );
  }
}

export function getEntry(id: string): KnowledgeEntry | undefined {
  const row = db.prepare(`SELECT * FROM knowledge_entries WHERE id = ?`).get(id) as unknown as
    | KnowledgeEntryRow
    | undefined;
  return row ? rowToEntry(row) : undefined;
}

export interface KnowledgeQueryFilter {
  module?: string;
  category?: string;
  q?: string;
}

export function queryEntries(filter: KnowledgeQueryFilter): KnowledgeEntry[] {
  const clauses: string[] = [];
  const params: string[] = [];

  if (filter.module) {
    clauses.push("module = ?");
    params.push(filter.module);
  }
  if (filter.category) {
    clauses.push("category = ?");
    params.push(filter.category);
  }
  if (filter.q) {
    clauses.push("(title LIKE ? OR content LIKE ?)");
    params.push(`%${filter.q}%`, `%${filter.q}%`);
  }

  const where = clauses.length > 0 ? `WHERE ${clauses.join(" AND ")}` : "";
  const rows = db
    .prepare(`SELECT * FROM knowledge_entries ${where} ORDER BY module, category, title`)
    .all(...params) as unknown as KnowledgeEntryRow[];
  return rows.map(rowToEntry);
}

export function countEntries(): number {
  const { count } = db.prepare(`SELECT COUNT(*) AS count FROM knowledge_entries`).get() as unknown as {
    count: number;
  };
  return count;
}
