import { randomUUID } from "node:crypto";
import { config } from "../config/env.js";
import { getLatestSnapshot } from "../database/repositorySnapshotsRepository.js";
import { countEntries, replaceAllEntries } from "../database/knowledgeRepository.js";
import { ingestMarkdownKnowledge } from "./ingestion/markdownIngester.js";
import { ingestSnapshotKnowledge } from "./ingestion/snapshotIngester.js";
import type { KnowledgeEntry } from "./types.js";

export class KnowledgeIngestionError extends Error {
  constructor(
    message: string,
    public readonly statusCode: number,
  ) {
    super(message);
  }
}

/**
 * Requires a repository snapshot (Step 3) to already exist — the AI
 * orchestrator's locator/test-case knowledge comes from it, not from
 * re-parsing LIMSTESTING itself.
 */
export function ingestKnowledgeBase(): { entryCount: number } {
  if (!config.limsTestingProjectPath) {
    throw new KnowledgeIngestionError("LIMS_TESTING_PROJECT_PATH is not configured on the backend.", 500);
  }

  const snapshot = getLatestSnapshot();
  if (!snapshot) {
    throw new KnowledgeIngestionError(
      "No repository snapshot exists yet — trigger POST /api/repository-analysis/snapshot first.",
      409,
    );
  }

  const now = new Date().toISOString();
  const rawEntries = [
    ...ingestSnapshotKnowledge(snapshot),
    ...ingestMarkdownKnowledge(config.limsTestingProjectPath),
  ];
  const entries: KnowledgeEntry[] = rawEntries.map((entry) => ({
    ...entry,
    id: randomUUID(),
    ingestedAt: now,
  }));

  replaceAllEntries(entries);
  return { entryCount: countEntries() };
}
