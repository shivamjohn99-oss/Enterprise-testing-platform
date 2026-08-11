import type { CandidateLocator } from "./types.js";

interface RawCandidate {
  selector?: unknown;
  description?: unknown;
  confidence?: unknown;
}

export function normalizeCandidates(raw: unknown): CandidateLocator[] {
  if (!Array.isArray(raw)) return [];

  const candidates: CandidateLocator[] = [];
  for (const item of raw as unknown[]) {
    if (typeof item !== "object" || item === null) continue;
    const obj = item as RawCandidate;
    if (typeof obj.selector !== "string" || obj.selector.length === 0) continue;

    const confidence = typeof obj.confidence === "number" ? Math.max(0, Math.min(1, obj.confidence)) : 0;
    const description = typeof obj.description === "string" ? obj.description : "";
    candidates.push({ selector: obj.selector, description, confidence });
  }
  return candidates.sort((a, b) => b.confidence - a.confidence);
}

export function bestCandidate(candidates: CandidateLocator[]): CandidateLocator | null {
  return candidates[0] ?? null;
}
