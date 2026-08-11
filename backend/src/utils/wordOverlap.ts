/**
 * Small, shared keyword-overlap scoring used wherever this codebase needs a
 * cheap "does this evidence topically match that record" signal without a
 * real NLP dependency (Step 6's known-defect matcher, Step 8's duplicate
 * scenario detection). Deliberately simple — see plans/DECISIONS.md for the
 * calibration lessons (require several real overlapping words, not just a
 * high fraction of a short text; strip test/bug IDs; generic report
 * boilerplate is not a topical signal).
 */

const DEFAULT_STOPWORDS = new Set([
  "the", "a", "an", "is", "are", "was", "were", "to", "for", "of", "in", "on", "at",
  "and", "or", "with", "this", "that", "it", "be", "by", "as", "not", "no", "does",
  "do", "than", "then", "from", "into", "its", "any", "all",
]);

const ID_PATTERN = /\b[A-Za-z]+-[A-Za-z0-9]+-\d+\b/g;

export interface WordOverlapOptions {
  stopwords?: Iterable<string>;
  minWordLength?: number;
  stripIds?: boolean;
}

export function significantWords(text: string, options: WordOverlapOptions = {}): Set<string> {
  const stopwords = options.stopwords ? new Set(options.stopwords) : DEFAULT_STOPWORDS;
  const minLength = options.minWordLength ?? 3;
  const cleaned = options.stripIds ? text.replace(ID_PATTERN, " ") : text;

  return new Set(
    cleaned
      .toLowerCase()
      .replace(/[^a-z0-9#'\s]/g, " ")
      .split(/\s+/)
      .filter((word) => word.length > minLength && !stopwords.has(word)),
  );
}

export function overlapCount(a: Set<string>, b: Set<string>): number {
  return [...a].filter((word) => b.has(word)).length;
}
