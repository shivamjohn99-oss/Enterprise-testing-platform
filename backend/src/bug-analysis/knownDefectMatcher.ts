import { retrieveKnowledge } from "../knowledge/retrieval/knowledgeRetriever.js";
import type { KnowledgeEntry } from "../knowledge/types.js";

export interface DefectMatch {
  entry: KnowledgeEntry;
  score: number;
}

const STOPWORDS = new Set([
  "the", "a", "an", "is", "are", "was", "were", "to", "for", "of", "in", "on", "at",
  "and", "or", "with", "this", "that", "it", "be", "by", "as", "not", "no", "does",
  "do", "than", "then", "from", "into", "its", "any", "all", "expect", "locator",
  // Generic QA-report boilerplate — present in nearly every defect's free-text
  // content regardless of subject, so must not count as a topical signal.
  "expected", "received", "actual", "steps", "reproduce", "reproducible",
  "severity", "confirmed", "status", "description", "summary", "note", "see",
  "also", "using", "after", "before", "when", "should", "would", "could",
  "which", "where", "what", "how", "why", "test", "tests", "testing", "known",
  "defect", "defects", "bug", "bugs", "fails", "failed", "failure", "toast",
]);

// Test/bug IDs (PREG-BR-018, BUG-PREG-001, ...) are identifiers, not
// semantically meaningful words — left in, they either inflate overlap
// coincidentally (both happen to be "preg"-prefixed) or dilute it (the
// specific number never matches). Stripped before tokenizing.
const ID_PATTERN = /\b[A-Za-z]+-[A-Za-z0-9]+-\d+\b/g;

// Crude plural/tense normalization (drop a trailing "s") so "renders"
// matches a title's "render" — cheap, deliberately not a real stemmer.
function normalize(word: string): string {
  if (word.length > 4 && word.endsWith("s") && !word.endsWith("ss")) return word.slice(0, -1);
  return word;
}

function significantWords(text: string): Set<string> {
  return new Set(
    text
      .replace(ID_PATTERN, " ")
      .toLowerCase()
      .replace(/[^a-z0-9#'\s]/g, " ")
      .split(/\s+/)
      .filter((word) => word.length > 2 && !STOPWORDS.has(word))
      .map(normalize),
  );
}

/**
 * Conservative by design (see plans/DECISIONS.md — "prefer no match over a
 * wrong fast-path match", and plans/LEARNINGS.md for the false-positive
 * this replaced). A defect's free-text `content` is verbose report
 * boilerplate ("Steps to reproduce", "Expected:", etc.) that overlaps with
 * almost any evidence purely by chance — it's used only as a small tie
 * breaking boost, never the primary signal. The `title` is short and
 * specific, so matching is anchored there: a strong match requires several
 * real title-word hits, AND those hits must cover a real fraction of the
 * title's own (short) vocabulary — not diluted by how much unrelated noise
 * happens to be in the evidence text.
 */
const MIN_TITLE_OVERLAP = 3;
const STRONG_MATCH_THRESHOLD = 0.5;
const CONTENT_ONLY_WEIGHT = 0.1;

export function matchKnownDefect(evidenceText: string, module: string): DefectMatch | null {
  const defects = retrieveKnowledge({ module, category: "defect" });
  if (defects.length === 0) return null;

  const evidenceWords = significantWords(evidenceText);
  if (evidenceWords.size === 0) return null;

  let best: DefectMatch | null = null;
  for (const entry of defects) {
    const titleWords = significantWords(entry.title);
    if (titleWords.size === 0) continue;
    const contentWords = significantWords(entry.content);

    const titleOverlap = [...evidenceWords].filter((word) => titleWords.has(word));
    if (titleOverlap.length < MIN_TITLE_OVERLAP) continue;

    const contentOnlyOverlap = [...evidenceWords].filter(
      (word) => contentWords.has(word) && !titleWords.has(word),
    );
    const score = titleOverlap.length / titleWords.size + contentOnlyOverlap.length * CONTENT_ONLY_WEIGHT;

    if (!best || score > best.score) {
      best = { entry, score };
    }
  }

  if (!best || best.score < STRONG_MATCH_THRESHOLD) return null;
  return best;
}
