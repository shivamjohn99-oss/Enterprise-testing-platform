import type { KnowledgeEntry } from "../types.js";
import { getEntry, queryEntries } from "../../database/knowledgeRepository.js";

export interface KnowledgeQuery {
  module?: string;
  category?: string;
  q?: string;
}

export function retrieveKnowledge(query: KnowledgeQuery): KnowledgeEntry[] {
  return queryEntries(query);
}

export function retrieveKnowledgeEntry(id: string): KnowledgeEntry | undefined {
  return getEntry(id);
}
