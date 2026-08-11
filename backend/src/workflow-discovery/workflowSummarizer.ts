import { dispatch } from "../ai/agentManager.js";
import type { WorkflowMap } from "./types.js";

/**
 * AI is used only for this human-readability layer — the capture/walk
 * itself (workflowWalker.ts) is fully deterministic. A summarization
 * failure (e.g. no API key configured) must never fail the discovery run
 * itself: returns null rather than throwing. See plans/DECISIONS.md.
 */
export async function summarizeWorkflow(map: WorkflowMap): Promise<string | null> {
  try {
    const task = JSON.stringify({
      module: map.module,
      entryPoint: map.entryPoint,
      steps: map.steps.map((step) => ({ label: step.label, url: step.capture.url, title: step.capture.title })),
    });
    const result = await dispatch({
      agentType: "workflow-summary",
      task,
      module: map.module,
      category: "workflow",
    });
    return result.status === "success" ? result.text : null;
  } catch {
    return null;
  }
}
