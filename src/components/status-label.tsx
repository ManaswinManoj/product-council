import { STATUSES, VERDICTS, type EvaluationStatus, type Verdict } from "@/lib/product-intelligence";

const dotTone = { go: "bg-go", conditions: "bg-conditions", evidence: "bg-evidence", nogo: "bg-nogo" } as const;

export function VerdictLabel({ verdict }: { verdict: string | null }) {
  const item = verdict && verdict in VERDICTS ? VERDICTS[verdict as Verdict] : null;
  if (!item) return <span className="text-ink-3">—</span>;
  return <span className="inline-flex items-center gap-2 text-sm"><span className={`size-1.5 rounded-full ${dotTone[item.tone]}`} aria-hidden="true" />{item.label}</span>;
}

export function StatusLabel({ status }: { status: string }) {
  const label = status in STATUSES ? STATUSES[status as EvaluationStatus] : status;
  return <span className="text-xs uppercase tracking-[0.08em] text-ink-2">{label}</span>;
}