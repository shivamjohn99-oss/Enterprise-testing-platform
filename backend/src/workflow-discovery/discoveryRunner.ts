import { randomUUID } from "node:crypto";
import { walkModule, WorkflowDiscoveryError } from "./workflowWalker.js";
import { summarizeWorkflow } from "./workflowSummarizer.js";
import * as repo from "../database/workflowDiscoveryRepository.js";
import { insertEntries } from "../database/knowledgeRepository.js";
import type { WorkflowComparison, WorkflowComparisonEntry, WorkflowDiscoveryRun, WorkflowMap } from "./types.js";
import type { KnowledgeEntry } from "../knowledge/types.js";
import { retrieveKnowledge } from "../knowledge/retrieval/knowledgeRetriever.js";

export { WorkflowDiscoveryError };

function pushDiscoveredWorkflowKnowledge(map: WorkflowMap, narrative: string | null): void {
  const now = new Date().toISOString();
  const entries: KnowledgeEntry[] = [
    {
      id: randomUUID(),
      module: map.module,
      category: "workflow",
      title: `${map.module} — discovered workflow (${map.capturedAt})`,
      content: JSON.stringify({
        entryPoint: map.entryPoint,
        steps: map.steps.map((step) => ({ label: step.label, url: step.capture.url, title: step.capture.title })),
        narrative,
      }),
      sourceFile: `workflow-discovery-run:${map.id}`,
      sourceType: "discovered",
      ingestedAt: now,
    },
  ];
  insertEntries(entries);
}

export async function runDiscovery(module: string): Promise<WorkflowDiscoveryRun> {
  const id = randomUUID();
  const startedAt = new Date().toISOString();

  const run: WorkflowDiscoveryRun = {
    id,
    module,
    entryPoint: "",
    status: "running",
    capturedMap: null,
    aiNarrative: null,
    startedAt,
    finishedAt: null,
    errorMessage: null,
  };
  repo.insertRun(run);

  try {
    const map = await walkModule(module);
    const narrative = await summarizeWorkflow(map);
    const finishedAt = new Date().toISOString();
    repo.updateRunCompleted(id, map, narrative, finishedAt);
    pushDiscoveredWorkflowKnowledge(map, narrative);
    const completed = repo.getRun(id);
    if (!completed) throw new WorkflowDiscoveryError("Run vanished immediately after completion.", 500);
    return completed;
  } catch (err) {
    const finishedAt = new Date().toISOString();
    const message = err instanceof Error ? err.message : "Unknown discovery error";
    repo.updateRunFailed(id, message, finishedAt);
    if (err instanceof WorkflowDiscoveryError) throw err;
    throw new WorkflowDiscoveryError(`Discovery run failed: ${message}`, 502);
  }
}

export function getDiscoveryRun(id: string): WorkflowDiscoveryRun | undefined {
  return repo.getRun(id);
}

const STOPWORDS = new Set([
  "the", "a", "an", "is", "are", "to", "for", "of", "in", "on", "at", "and", "or",
  "with", "this", "that", "per", "same", "no", "not", "only", "step",
  // Generic, structural words repeated across nearly every section/step
  // title in this domain ("Registration Details", "Booking Details", ...) —
  // a single shared hit on one of these is not a real topical signal. Found
  // live during Step 7 verification (see plans/LEARNINGS.md).
  "details", "page", "front", "desk", "into", "rule", "rules", "auto", "business",
]);

function significantWords(text: string): Set<string> {
  return new Set(
    text
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, " ")
      .split(/\s+/)
      .filter((word) => word.length > 3 && !STOPWORDS.has(word)),
  );
}

/**
 * Deliberately simple: does any discovered step's label share real
 * vocabulary with a documented workflow section's title+content? Good
 * enough to surface "agreement" vs. "documented but not observed" (this
 * step's actual value), not a general-purpose semantic diff. Requires at
 * least two shared words — one alone (even a real word, not just a
 * stopword) is too often a coincidental structural echo rather than a
 * genuine topical match. See plans/LEARNINGS.md.
 */
const MIN_WORD_OVERLAP = 2;

export function compareRun(runId: string): WorkflowComparison {
  const run = repo.getRun(runId);
  if (!run) throw new WorkflowDiscoveryError(`Unknown discovery run: ${runId}`, 404);
  if (!run.capturedMap) {
    throw new WorkflowDiscoveryError("This run has no captured workflow map to compare (it may have failed).", 409);
  }

  const documented = retrieveKnowledge({ module: run.module, category: "workflow" }).filter(
    (entry) => entry.sourceType === "markdown",
  );

  const discoveredWords = run.capturedMap.steps.map((step) => ({
    label: step.label,
    words: significantWords(`${step.label} ${step.capture.title}`),
  }));

  const agreements: WorkflowComparisonEntry[] = [];
  const discrepanciesDocumentedOnly: WorkflowComparisonEntry[] = [];

  for (const doc of documented) {
    const docWords = significantWords(`${doc.title} ${doc.content.slice(0, 500)}`);
    const match = discoveredWords.find(
      (step) => [...step.words].filter((word) => docWords.has(word)).length >= MIN_WORD_OVERLAP,
    );
    if (match) {
      agreements.push({ documentedTitle: doc.title, matched: true, matchedStepLabel: match.label });
    } else {
      discrepanciesDocumentedOnly.push({ documentedTitle: doc.title, matched: false, matchedStepLabel: null });
    }
  }

  const observedOnlySteps = discoveredWords
    .filter(
      (step) =>
        !documented.some((doc) => {
          const docWords = significantWords(`${doc.title} ${doc.content.slice(0, 500)}`);
          return [...step.words].filter((word) => docWords.has(word)).length >= MIN_WORD_OVERLAP;
        }),
    )
    .map((step) => step.label);

  return { runId, agreements, discrepanciesDocumentedOnly, observedOnlySteps };
}
