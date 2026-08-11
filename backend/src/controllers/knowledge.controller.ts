import type { Request, Response } from "express";
import { ingestKnowledgeBase, KnowledgeIngestionError } from "../knowledge/ingestKnowledgeBase.js";
import { retrieveKnowledge, retrieveKnowledgeEntry } from "../knowledge/retrieval/knowledgeRetriever.js";
import type { KnowledgeEntry } from "../knowledge/types.js";

export function postIngest(
  _req: Request,
  res: Response<{ entryCount: number } | { error: string }>,
): void {
  try {
    const result = ingestKnowledgeBase();
    res.status(200).json(result);
  } catch (err) {
    if (err instanceof KnowledgeIngestionError) {
      res.status(err.statusCode).json({ error: err.message });
      return;
    }
    throw err;
  }
}

export function listKnowledge(req: Request, res: Response<KnowledgeEntry[]>): void {
  const module = typeof req.query.module === "string" ? req.query.module : undefined;
  const category = typeof req.query.category === "string" ? req.query.category : undefined;
  const q = typeof req.query.q === "string" ? req.query.q : undefined;
  res.json(retrieveKnowledge({ module, category, q }));
}

export function getKnowledgeEntry(
  req: Request,
  res: Response<KnowledgeEntry | { error: string }>,
): void {
  const { id } = req.params;
  if (typeof id !== "string") {
    res.status(400).json({ error: "Missing knowledge entry id." });
    return;
  }
  const entry = retrieveKnowledgeEntry(id);
  if (!entry) {
    res.status(404).json({ error: `Unknown knowledge entry: ${id}` });
    return;
  }
  res.json(entry);
}
