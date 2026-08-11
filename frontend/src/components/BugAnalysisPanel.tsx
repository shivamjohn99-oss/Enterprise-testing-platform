import { useState } from "react";
import type { BugAnalysis } from "@enterprise-testing-portal/shared";

function BugAnalysisRow({ analysis }: { analysis: BugAnalysis }) {
  const [expanded, setExpanded] = useState(false);

  return (
    <div className="bug-analysis-row">
      <button
        type="button"
        className="bug-analysis-row__header"
        onClick={() => setExpanded((e) => !e)}
      >
        <span className="bug-analysis-row__toggle">{expanded ? "▾" : "▸"}</span>
        <span className="bug-analysis-row__id">{analysis.testCaseId ?? "—"}</span>
        <span className={`bug-severity bug-severity--${analysis.severity}`}>{analysis.severity}</span>
        {analysis.matchesKnownDefectId && (
          <span className="bug-analysis-row__known">Matches known defect: {analysis.matchesKnownDefectId}</span>
        )}
      </button>
      {expanded && (
        <dl className="bug-analysis-row__details">
          <div className="bug-analysis-row__details-wide">
            <dt>Probable Root Cause</dt>
            <dd>{analysis.probableRootCause}</dd>
          </div>
          <div>
            <dt>Confidence</dt>
            <dd>{Math.round(analysis.confidence * 100)}%</dd>
          </div>
          <div>
            <dt>Matches Known Defect</dt>
            <dd>{analysis.matchesKnownDefectId ?? "None — newly analyzed"}</dd>
          </div>
          <div className="bug-analysis-row__details-wide">
            <dt>Recommendation</dt>
            <dd>{analysis.recommendation}</dd>
          </div>
          {analysis.evidenceUsed.length > 0 && (
            <div className="bug-analysis-row__details-wide">
              <dt>Evidence Used</dt>
              <dd>
                <pre>{analysis.evidenceUsed.join("\n")}</pre>
              </dd>
            </div>
          )}
        </dl>
      )}
    </div>
  );
}

export function BugAnalysisPanel({ analyses }: { analyses: BugAnalysis[] }) {
  return (
    <section className="bug-analysis-panel">
      <h3>Bug Report ({analyses.length})</h3>
      {analyses.length === 0 ? (
        <p className="text-muted">No failures were analyzed for this run.</p>
      ) : (
        <div className="bug-analysis-list">
          {analyses.map((analysis) => (
            <BugAnalysisRow key={analysis.id} analysis={analysis} />
          ))}
        </div>
      )}
    </section>
  );
}
