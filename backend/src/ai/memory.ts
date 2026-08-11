export interface MemoryEntry {
  role: "user" | "assistant";
  content: string;
}

/**
 * Short-term, in-memory only — scoped to what a single multi-turn agent
 * session needs. Not persisted: if the backend restarts mid-session, that
 * session's memory is gone, same tradeoff already accepted for in-flight
 * test runs (see database/db.ts's orphaned-run sweep).
 */
const sessions = new Map<string, MemoryEntry[]>();

export function appendMemory(sessionId: string, entry: MemoryEntry): void {
  const history = sessions.get(sessionId) ?? [];
  history.push(entry);
  sessions.set(sessionId, history);
}

export function getMemory(sessionId: string): MemoryEntry[] {
  return sessions.get(sessionId) ?? [];
}

export function clearMemory(sessionId: string): void {
  sessions.delete(sessionId);
}
