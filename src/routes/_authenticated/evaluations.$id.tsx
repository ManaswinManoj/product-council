import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import type { EvaluationStatus } from "@/lib/product-intelligence";

export const Route = createFileRoute("/_authenticated/evaluations/$id")({ head: () => ({ meta: [
  { title: "Evaluation brief — Product Intelligence OS" }, { name: "description", content: "Review an evidence-backed feature decision brief." }, { property: "og:title", content: "Evaluation brief — Product Intelligence OS" }, { property: "og:description", content: "Review an evidence-backed feature decision brief." }, { property: "og:type", content: "article" }, { name: "twitter:card", content: "summary_large_image" },
] }), component: EvaluationBrief });

type Evaluation = {
  id: string;
  feature_title: string;
  prepared_for: string | null;
  status: EvaluationStatus;
  error: string | null;
  created_at: string;
};

type Perspective = "customer" | "business" | "technical" | "security" | "compliance" | "dependency";
type Model = "gemini" | "openai";
type AgentRun = {
  id: string;
  perspective: Perspective;
  model: Model;
  output: { score?: number | string } | null;
  created_at?: string;
};

const STAGES = [
  "Reading evidence",
  "Council analysis",
  "Cross-review",
  "Scoring",
  "Drafting brief",
  "Assurance checks",
] as const;

const STAGE_BY_STATUS: Partial<Record<EvaluationStatus, number>> = {
  queued: 0,
  ingesting: 0,
  analysing: 1,
  reviewing: 2,
  scoring: 3,
  synthesising: 4,
  evaluating: 5,
};

const PERSPECTIVES: { key: Perspective; label: string }[] = [
  { key: "customer", label: "Customer value" },
  { key: "business", label: "Business impact" },
  { key: "technical", label: "Technical feasibility" },
  { key: "security", label: "Security" },
  { key: "compliance", label: "Compliance" },
  { key: "dependency", label: "Dependencies" },
];

function EvaluationBrief() {
  const { id } = Route.useParams();
  const navigate = useNavigate();
  const [evaluation, setEvaluation] = useState<Evaluation | null>(null);
  const [agentRuns, setAgentRuns] = useState<AgentRun[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [retrying, setRetrying] = useState(false);
  const [retryError, setRetryError] = useState("");

  const refetch = useCallback(async () => {
    const [{ data: evaluationData, error: evaluationError }, { data: runData, error: runsError }] = await Promise.all([
      supabase.from("evaluations" as never).select("id,feature_title,prepared_for,status,error,created_at").eq("id", id).single(),
      supabase.from("agent_runs" as never).select("id,perspective,model,output,created_at").eq("evaluation_id", id).order("created_at", { ascending: true }),
    ]);
    if (evaluationError) setLoadError(evaluationError.message);
    else {
      setEvaluation(evaluationData as unknown as Evaluation);
      setLoadError("");
    }
    if (!runsError) setAgentRuns((runData ?? []) as unknown as AgentRun[]);
    setLoading(false);
  }, [id]);

  useEffect(() => {
    void refetch();
    const channel = supabase
      .channel(`evaluation-progress-${id}`)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "evaluations", filter: `id=eq.${id}` }, () => { void refetch(); })
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "agent_runs", filter: `evaluation_id=eq.${id}` }, () => { void refetch(); })
      .subscribe();
    const interval = window.setInterval(() => { void refetch(); }, 10_000);
    return () => {
      window.clearInterval(interval);
      void supabase.removeChannel(channel);
    };
  }, [id, refetch]);

  useEffect(() => {
    if (evaluation?.status === "draft") navigate({ to: "/new", search: { id }, replace: true });
  }, [evaluation?.status, id, navigate]);

  async function retry() {
    setRetrying(true);
    setRetryError("");
    const { error } = await supabase.functions.invoke("start-evaluation", { body: { evaluation_id: id } });
    if (error) setRetryError(error.message);
    else await refetch();
    setRetrying(false);
  }

  if (loading) return <p className="text-sm text-ink-2">Loading brief…</p>;
  if (loadError || !evaluation) return <ErrorNote message={loadError || "This evaluation could not be found."} />;
  if (evaluation.status === "draft") return null;
  if (evaluation.status === "ready" || evaluation.status === "decided") return <><p className="text-xs uppercase tracking-[0.08em] text-ink-2">Decision brief</p><h1 className="mt-3 font-display text-[40px] leading-none">Brief ready</h1></>;
  if (evaluation.status === "failed") return <FailedState evaluation={evaluation} retrying={retrying} retryError={retryError} onRetry={retry} />;

  const currentStage = STAGE_BY_STATUS[evaluation.status] ?? 0;
  const isDelayed = Date.now() - new Date(evaluation.created_at).getTime() > 12 * 60 * 1000;

  return <article>
    <header className="border-b border-rule pb-8">
      <p className="text-xs uppercase tracking-[0.08em] text-ink-2">Brief in preparation</p>
      <h1 className="mt-3 max-w-4xl font-display text-[40px] leading-[1.08]">{evaluation.feature_title}</h1>
      <p className="mt-5 text-sm text-ink-2">Commissioned {formatDateTime(evaluation.created_at)} · Prepared for {evaluation.prepared_for || "—"}</p>
    </header>

    <div className="grid gap-14 py-10 lg:grid-cols-[minmax(260px,0.72fr)_minmax(520px,1.28fr)]">
      <section aria-labelledby="stage-ledger-title">
        <h2 id="stage-ledger-title" className="text-xs font-medium uppercase tracking-[0.08em] text-ink-2">Stage ledger</h2>
        <ol className="mt-5 border-t border-rule">
          {STAGES.map((stage, index) => {
            const state = index < currentStage ? "complete" : index === currentStage ? "current" : "pending";
            return <li key={stage} className={`flex min-h-14 items-center gap-3 border-b border-rule text-sm ${state === "current" ? "text-primary" : state === "complete" ? "text-ink" : "text-ink-3"}`}>
              <span className="flex size-4 shrink-0 items-center justify-center" aria-hidden="true">{state === "complete" ? <span className="text-base leading-none">✓</span> : state === "current" ? <span className="preparation-pulse size-1.5 rounded-full bg-primary" /> : null}</span>
              <span>{stage}</span><span className="sr-only">{state}</span>
            </li>;
          })}
        </ol>
      </section>

      <section aria-labelledby="council-title">
        <h2 id="council-title" className="font-display text-[28px]">Council</h2>
        <div className="mt-5 overflow-x-auto">
          <table className="w-full min-w-[520px] border-collapse text-left">
            <thead><tr className="border-y border-rule"><th className="h-10 text-xs font-medium uppercase tracking-[0.08em] text-ink-2">Perspective</th><th className="h-10 px-4 text-xs font-medium uppercase tracking-[0.08em] text-ink-2">Gemini</th><th className="h-10 pl-4 text-xs font-medium uppercase tracking-[0.08em] text-ink-2">OpenAI</th></tr></thead>
            <tbody>{PERSPECTIVES.map((perspective) => <tr key={perspective.key} className="h-14 border-b border-rule"><th className="pr-4 text-sm font-normal text-ink">{perspective.label}</th>{(["gemini", "openai"] as const).map((model) => <td key={model} className="px-4 last:pr-0"><CouncilResult run={latestRun(agentRuns, perspective.key, model)} /></td>)}</tr>)}</tbody>
          </table>
        </div>
      </section>
    </div>

    <footer className="border-t border-rule pt-6 text-sm leading-6 text-ink-2">
      <p>Typically 3–6 minutes. You can leave this page; the brief will appear in your Portfolio when ready.</p>
      {isDelayed && <p className="mt-2">This is taking longer than usual.</p>}
    </footer>
  </article>;
}

function latestRun(runs: AgentRun[], perspective: Perspective, model: Model) {
  return runs.filter((run) => run.perspective === perspective && run.model === model).at(-1);
}

function CouncilResult({ run }: { run?: AgentRun | undefined }) {
  if (!run) return <span className="font-mono text-xs text-ink-3">—</span>;
  const rawScore = run.output?.score;
  const numericScore = typeof rawScore === "string" ? Number(rawScore) : rawScore;
  const score = typeof numericScore === "number" && Number.isFinite(numericScore) ? numericScore : null;
  return <span className="font-mono text-xs text-ink">Complete{score === null ? "" : ` · ${score}/5`}</span>;
}

function FailedState({ evaluation, retrying, retryError, onRetry }: { evaluation: Evaluation; retrying: boolean; retryError: string; onRetry: () => void }) {
  return <section className="mx-auto max-w-[720px]"><p className="text-xs uppercase tracking-[0.08em] text-ink-2">Brief preparation failed</p><h1 className="mt-3 font-display text-[40px] leading-tight">{evaluation.feature_title}</h1><div className="mt-10 border border-nogo bg-surface p-5"><p className="text-sm leading-6 text-nogo">{evaluation.error || "The brief could not be prepared."}</p></div>{retryError && <div className="mt-4"><ErrorNote message={retryError} /></div>}<Button className="mt-6" variant="secondary" disabled={retrying} onClick={onRetry}>{retrying ? "Retrying…" : "Retry"}</Button></section>;
}

function ErrorNote({ message }: { message: string }) { return <p role="alert" className="border border-nogo bg-surface px-4 py-3 text-sm text-nogo">{message}</p>; }

function formatDateTime(value: string) {
  return new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(value));
}