export const VERDICTS = {
  go: { label: "Proceed", tone: "go" },
  go_with_conditions: { label: "Proceed with conditions", tone: "conditions" },
  need_more_evidence: { label: "Evidence required", tone: "evidence" },
  no_go: { label: "Do not proceed", tone: "nogo" },
} as const;

export const STATUSES = {
  draft: "Draft", queued: "Queued", ingesting: "Reading evidence",
  analysing: "Council analysing", reviewing: "Cross-review", scoring: "Scoring",
  synthesising: "Drafting brief", evaluating: "Assurance checks",
  ready: "Awaiting decision", decided: "Decided", failed: "Failed",
} as const;

export type Verdict = keyof typeof VERDICTS;
export type EvaluationStatus = keyof typeof STATUSES;

export function confidenceLabel(value: number) {
  if (value >= 75) return "High";
  if (value >= 50) return "Medium";
  return "Low";
}