import { useCallback, useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Confidence } from "@/components/confidence";
import { supabase } from "@/integrations/supabase/client";
import { VERDICTS, confidenceLabel, type Verdict } from "@/lib/product-intelligence";

type Perspective = "customer" | "business" | "technical" | "security" | "compliance" | "dependency";
type KeyPoint = { text: string; evidence?: string[]; status?: "agreed" | "contested" | "single" };
type BriefContent = {
  headline?: string;
  verdict?: Verdict;
  overall_confidence?: number;
  executive_summary?: string;
  what_would_change?: string[];
  perspectives?: { perspective: Perspective; summary?: string; score?: number; confidence?: number; contested?: boolean; key_points?: KeyPoint[] }[];
  risks?: { risk: string; severity: "high" | "medium" | "low"; perspective?: string; mitigation?: string; evidence?: string[] }[];
  assumptions?: { text: string; perspective?: string }[];
  unknowns?: { text: string; perspective?: string; how_to_close?: string }[];
  conditions?: string[];
  next_steps?: { action: string; owner_role?: string; timeframe?: string }[];
};
type Chunk = { label: string; category: string | null; content: string; file_id: string | null; file_name: string | null };
type Decision = { id: string; pm_verdict: Verdict; overrode_ai: boolean; reason: string | null; decided_at: string };
export type BriefEvaluation = { id: string; feature_title: string; prepared_for: string | null; created_at: string };

const PERSPECTIVE_LABELS: Record<Perspective, string> = {
  customer: "Customer value", business: "Business impact", technical: "Technical feasibility",
  security: "Security", compliance: "Compliance", dependency: "Dependencies",
};
const ORDER: Perspective[] = ["customer", "business", "technical", "security", "compliance", "dependency"];
const TONE_TEXT = { go: "text-go", conditions: "text-conditions", evidence: "text-evidence", nogo: "text-nogo" } as const;
const TONE_BOX = {
  go: "border-go bg-go/[0.08]", conditions: "border-conditions bg-conditions/[0.08]",
  evidence: "border-evidence bg-evidence/[0.08]", nogo: "border-nogo bg-nogo/[0.08]",
} as const;
const SEVERITY = { high: { label: "High", dot: "bg-nogo" }, medium: { label: "Medium", dot: "bg-conditions" }, low: { label: "Low", dot: "bg-ink-3" } } as const;
const DECISION_OPTIONS: { value: Verdict; label: string }[] = [
  { value: "go", label: "Proceed" }, { value: "go_with_conditions", label: "Proceed with conditions" },
  { value: "need_more_evidence", label: "Request more evidence" }, { value: "no_go", label: "Do not proceed" },
];
const TABS = ["Brief", "Evidence", "Council", "Assurance"] as const;

const label = "text-xs font-medium uppercase tracking-[0.08em] text-ink-2";
const sectionTitle = "font-display text-[28px] leading-tight";

export function DecisionBrief({ evaluation, onDecided }: { evaluation: BriefEvaluation; onDecided: () => void }) {
  const [content, setContent] = useState<BriefContent | null>(null);
  const [chunks, setChunks] = useState<Record<string, Chunk>>({});
  const [decision, setDecision] = useState<Decision | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [tab, setTab] = useState<(typeof TABS)[number]>("Brief");
  const [openChunk, setOpenChunk] = useState<string | null>(null);

  const load = useCallback(async () => {
    const [briefRes, chunkRes, decisionRes] = await Promise.all([
      supabase.from("briefs" as never).select("content").eq("evaluation_id", evaluation.id).order("created_at" as never, { ascending: false }).limit(1).maybeSingle(),
      supabase.from("evidence_chunks" as never).select("label,category,content,file_id,evidence_files(file_name)").eq("evaluation_id", evaluation.id),
      supabase.from("decisions" as never).select("id,pm_verdict,overrode_ai,reason,decided_at").eq("evaluation_id", evaluation.id).order("decided_at" as never, { ascending: false }).limit(1).maybeSingle(),
    ]);
    if (briefRes.error) setError(briefRes.error.message);
    else setContent(((briefRes.data as { content?: BriefContent } | null)?.content) ?? null);
    if (!chunkRes.error) {
      const map: Record<string, Chunk> = {};
      for (const row of (chunkRes.data ?? []) as unknown as (Omit<Chunk, "file_name"> & { evidence_files: { file_name: string } | { file_name: string }[] | null })[]) {
        const f = Array.isArray(row.evidence_files) ? row.evidence_files[0] : row.evidence_files;
        map[row.label] = { ...row, file_name: f?.file_name ?? null };
      }
      setChunks(map);
    }
    if (!decisionRes.error) setDecision((decisionRes.data as unknown as Decision) ?? null);
    setLoading(false);
  }, [evaluation.id]);

  useEffect(() => { void load(); }, [load]);

  if (loading) return <p className="text-sm text-ink-2">Loading brief…</p>;
  if (error) return <Note tone="nogo">{error}</Note>;
  if (!content) return <Note tone="nogo">The brief content is not available yet.</Note>;

  const verdict = content.verdict && content.verdict in VERDICTS ? VERDICTS[content.verdict] : null;
  const confidence = content.overall_confidence ?? null;
  const perspectives = ORDER.map((key) => content.perspectives?.find((p) => p.perspective === key)).filter(Boolean) as NonNullable<BriefContent["perspectives"]>;
  const chip = (e: string) => <CitationChip key={e} label={e} onOpen={setOpenChunk} />;

  return <article className="brief">
    <header className="flex flex-col gap-6 border-b border-rule pb-8 md:flex-row md:items-start md:justify-between">
      <div className="max-w-[760px]">
        <p className={label}>Decision brief · Prepared for {evaluation.prepared_for || "—"} · {formatDate(evaluation.created_at)}</p>
        <h1 className="mt-3 font-display text-[40px] leading-[1.08] tracking-[-0.01em]">{evaluation.feature_title}</h1>
        {content.headline && <p className="mt-4 font-display text-[20px] italic leading-snug text-ink-2">{content.headline}</p>}
      </div>
      <Button variant="link" className="h-auto shrink-0 p-0 print:hidden" onClick={() => window.print()}>Print / Save as PDF</Button>
    </header>

    <nav className="flex gap-6 border-b border-rule py-4 print:hidden" aria-label="Brief sections">
      {TABS.map((t) => <button key={t} type="button" onClick={() => setTab(t)} aria-current={tab === t ? "page" : undefined}
        className={`text-sm transition-colors duration-150 ${tab === t ? "text-ink underline underline-offset-8" : "text-ink-2 hover:text-ink"}`}>{t}</button>)}
    </nav>

    {tab !== "Brief" ? <p className="py-12 text-sm text-ink-2">Available shortly.</p> : <div className="py-10">
      <Row>
        <section className={`flex flex-col gap-6 rounded border p-6 sm:flex-row sm:items-end sm:justify-between ${verdict ? TONE_BOX[verdict.tone] : "border-rule bg-surface"}`} aria-labelledby="rec-title">
          <div>
            <p id="rec-title" className={label}>Recommendation</p>
            <p className={`mt-2 font-display text-[28px] leading-tight ${verdict ? TONE_TEXT[verdict.tone] : "text-ink"}`}>{verdict?.label ?? "—"}</p>
          </div>
          {confidence != null && <div className="sm:text-right">
            <p className="font-display text-[40px] leading-none">{confidence}</p>
            <p className="mt-2 text-xs text-ink-2">{confidenceLabel(confidence)} confidence</p>
            <span className="mt-2 block h-px w-24 bg-rule sm:ml-auto" aria-hidden="true"><span className="block h-px bg-primary" style={{ width: `${Math.max(0, Math.min(100, confidence))}%` }} /></span>
          </div>}
        </section>
      </Row>

      {content.executive_summary && <Row><Section title="Executive summary"><p className="font-display text-[18px] leading-[1.6]">{content.executive_summary}</p></Section></Row>}

      {!!content.what_would_change?.length && <Row><Section title="What would change this recommendation">
        <ol className="list-decimal space-y-2 pl-5 text-base leading-7 marker:font-mono marker:text-sm marker:text-ink-2">{content.what_would_change.map((w, i) => <li key={i}>{w}</li>)}</ol>
      </Section></Row>}

      <div className="print-break">
        <Row><h2 className={`${sectionTitle} mt-14 border-t border-rule pt-8`}>Assessment by perspective</h2></Row>
        {perspectives.map((p, index) => {
          const files = citedFiles(p.key_points?.flatMap((k) => k.evidence ?? []) ?? [], chunks);
          return <Row key={p.perspective} margin={files.length ? <div className="pt-10 text-xs leading-5 text-ink-2"><p className={label}>Evidence cited</p><ul className="mt-2 space-y-1">{files.map((f) => <li key={f}>{f}</li>)}</ul></div> : null}>
            <section className="border-b border-rule py-8">
              <div className="flex flex-wrap items-baseline justify-between gap-4">
                <h3 className="font-display text-[22px]"><span className="mr-3 font-mono text-sm text-ink-3">{String(index + 1).padStart(2, "0")}</span>{PERSPECTIVE_LABELS[p.perspective]}</h3>
                <div className="flex items-center gap-4">
                  {p.contested && <span className="text-xs font-medium uppercase tracking-[0.08em] text-contested">Contested</span>}
                  {p.score != null && <span className="font-mono text-xs">{p.score}/5</span>}
                  <Confidence value={p.confidence ?? null} />
                </div>
              </div>
              {p.summary && <p className="mt-4 text-base leading-7">{p.summary}</p>}
              {!!p.key_points?.length && <ul className="mt-5 space-y-4">{p.key_points.map((k, i) => <li key={i} className={`text-sm leading-6 ${k.status === "contested" ? "border-l-2 border-contested pl-4" : ""}`}>
                {k.status === "contested" && <p className="mb-1 text-xs text-contested">Models disagree</p>}
                {k.status === "single" && <p className="mb-1 text-xs text-ink-3">One model</p>}
                <span>{k.text}</span>{" "}<span className="inline-flex flex-wrap gap-1 align-middle">{(k.evidence ?? []).map(chip)}</span>
              </li>)}</ul>}
            </section>
          </Row>;
        })}
      </div>

      {!!content.risks?.length && <div className="print-break"><Row><Section title="Risk register">
        <div className="overflow-x-auto"><table className="w-full min-w-[640px] border-collapse text-left text-sm">
          <thead><tr className="border-y border-rule">{["Risk", "Perspective", "Severity", "Mitigation", "Evidence"].map((h) => <th key={h} className={`h-10 pr-4 ${label}`}>{h}</th>)}</tr></thead>
          <tbody>{content.risks.map((r, i) => <tr key={i} className="border-b border-rule align-top">
            <td className="py-3 pr-4">{r.risk}</td>
            <td className="py-3 pr-4 text-ink-2">{labelFor(r.perspective)}</td>
            <td className="py-3 pr-4"><span className="inline-flex items-center gap-2"><span className={`size-1.5 rounded-full ${SEVERITY[r.severity]?.dot ?? "bg-ink-3"}`} aria-hidden="true" />{SEVERITY[r.severity]?.label ?? r.severity}</span></td>
            <td className="py-3 pr-4 text-ink-2">{r.mitigation || "—"}</td>
            <td className="py-3"><span className="flex flex-wrap gap-1">{(r.evidence ?? []).map(chip)}</span></td>
          </tr>)}</tbody>
        </table></div>
      </Section></Row></div>}

      <Row><div className="mt-14 grid gap-10 border-t border-rule pt-8 md:grid-cols-2">
        <div><h2 className="font-display text-[22px]">Assumptions</h2>
          {content.assumptions?.length ? <ul className="mt-4 divide-y divide-rule border-t border-rule">{content.assumptions.map((a, i) => <li key={i} className="py-3 text-sm leading-6">{a.text}{a.perspective && <span className="ml-2 text-xs text-ink-3">{labelFor(a.perspective)}</span>}</li>)}</ul> : <p className="mt-4 text-sm text-ink-3">None recorded.</p>}
        </div>
        <div><h2 className="font-display text-[22px]">Unknowns</h2>
          {content.unknowns?.length ? <ul className="mt-4 divide-y divide-rule border-t border-rule">{content.unknowns.map((u, i) => <li key={i} className="py-3 text-sm leading-6"><p>{u.text}{u.perspective && <span className="ml-2 text-xs text-ink-3">{labelFor(u.perspective)}</span>}</p>{u.how_to_close && <p className="mt-1 text-ink-2">{u.how_to_close}</p>}</li>)}</ul> : <p className="mt-4 text-sm text-ink-3">None recorded.</p>}
        </div>
      </div></Row>

      {!!content.conditions?.length && <Row><Section title="Conditions"><ol className="list-decimal space-y-2 pl-5 leading-7 marker:font-mono marker:text-sm">{content.conditions.map((c, i) => <li key={i}>{c}</li>)}</ol></Section></Row>}

      {!!content.next_steps?.length && <Row><Section title="Next steps"><table className="w-full border-collapse text-left text-sm">
        <thead><tr className="border-y border-rule">{["Action", "Owner", "Timeframe"].map((h) => <th key={h} className={`h-10 pr-4 ${label}`}>{h}</th>)}</tr></thead>
        <tbody>{content.next_steps.map((s, i) => <tr key={i} className="h-12 border-b border-rule"><td className="py-3 pr-4">{s.action}</td><td className="py-3 pr-4 text-ink-2">{s.owner_role || "—"}</td><td className="py-3 font-mono text-xs">{s.timeframe || "—"}</td></tr>)}</tbody>
      </table></Section></Row>}

      <Row><RecordDecision evaluationId={evaluation.id} briefVerdict={content.verdict} decision={decision} onRecorded={() => { void load(); onDecided(); }} /></Row>
    </div>}

    {openChunk && <CitationPanel label={openChunk} chunk={chunks[openChunk]} onClose={() => setOpenChunk(null)} />}
  </article>;
}

function Row({ children, margin }: { children: React.ReactNode; margin?: React.ReactNode }) {
  return <div className="xl:grid xl:grid-cols-[minmax(0,760px)_300px] xl:gap-12">
    <div>{children}</div>
    <aside className="hidden xl:block print:hidden">{margin}</aside>
  </div>;
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return <section className="mt-14 border-t border-rule pt-8"><h2 className={`${sectionTitle} mb-5`}>{title}</h2>{children}</section>;
}

function CitationChip({ label: l, onOpen }: { label: string; onOpen: (l: string) => void }) {
  return <button type="button" onClick={() => onOpen(l)} className="citation-chip rounded-[3px] border border-rule-strong px-1.5 font-mono text-xs leading-5 text-ink transition-colors duration-150 hover:border-primary hover:text-primary" aria-label={`Open citation ${l}`}>
    <span className="print:hidden">{l}</span><span className="hidden print:inline">[{l}]</span>
  </button>;
}

function CitationPanel({ label: l, chunk, onClose }: { label: string; chunk?: Chunk | undefined; onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return <div className="fixed inset-0 z-50 print:hidden">
    <button type="button" aria-label="Close citation" className="absolute inset-0 h-full w-full cursor-default bg-ink/[0.08]" onClick={onClose} />
    <aside role="dialog" aria-modal="true" aria-labelledby="citation-title" className="absolute inset-y-0 right-0 flex w-full max-w-[420px] flex-col border-l border-rule bg-surface">
      <div className="flex items-start justify-between border-b border-rule p-6">
        <div>
          <p id="citation-title" className="font-mono text-sm">{l}</p>
          <p className="mt-2 text-sm text-ink">{chunk?.file_name || "Unknown source"}</p>
          {chunk?.category && <p className="mt-1 text-xs uppercase tracking-[0.08em] text-ink-2">{chunk.category}</p>}
        </div>
        <Button variant="link" className="h-auto p-0 text-sm" onClick={onClose} autoFocus>Close</Button>
      </div>
      <div className="flex-1 overflow-y-auto p-6 text-sm leading-7 whitespace-pre-wrap">{chunk?.content || "This citation's text is not available."}</div>
    </aside>
  </div>;
}

function RecordDecision({ evaluationId, briefVerdict, decision, onRecorded }: { evaluationId: string; briefVerdict?: Verdict | undefined; decision: Decision | null; onRecorded: () => void }) {
  const [choice, setChoice] = useState<Verdict | "">("");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const decidedLabel = useMemo(() => DECISION_OPTIONS.find((o) => o.value === decision?.pm_verdict)?.label, [decision]);

  if (decision) return <section className="mt-14 border-t border-rule pt-8">
    <h2 className={`${sectionTitle} mb-5`}>Decision</h2>
    <div className="border-l-2 border-ink pl-5">
      <p className="font-display text-[18px]">Decision recorded {formatDate(decision.decided_at)} — {decidedLabel ?? decision.pm_verdict}</p>
      {decision.reason && <p className="mt-3 text-base leading-7">{decision.reason}</p>}
      {decision.overrode_ai && <p className="mt-3 text-sm text-conditions">Differs from the recommendation</p>}
    </div>
  </section>;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!choice || !reason.trim()) { setError("Select a decision and give a rationale."); return; }
    setBusy(true); setError("");
    const { error: insertError } = await supabase.from("decisions" as never).insert({ evaluation_id: evaluationId, pm_verdict: choice, overrode_ai: choice !== briefVerdict, reason: reason.trim() } as never);
    if (insertError) { setError(insertError.message); setBusy(false); return; }
    const { error: updateError } = await supabase.from("evaluations" as never).update({ status: "decided" } as never).eq("id", evaluationId);
    if (updateError) setError(updateError.message);
    setBusy(false);
    onRecorded();
  }

  return <section className="mt-14 border-t border-rule pt-8 print:hidden">
    <h2 className={`${sectionTitle} mb-5`}>Record decision</h2>
    <form onSubmit={submit}>
      <fieldset>
        <legend className={label}>Decision</legend>
        <div className="mt-3 border-t border-rule">{DECISION_OPTIONS.map((o) => <label key={o.value} className="flex h-12 cursor-pointer items-center gap-3 border-b border-rule text-sm">
          <input type="radio" name="pm_verdict" value={o.value} checked={choice === o.value} onChange={() => setChoice(o.value)} className="size-4 accent-primary" required />{o.label}
        </label>)}</div>
      </fieldset>
      <label htmlFor="rationale" className={`mt-6 block ${label}`}>Rationale</label>
      <Textarea id="rationale" className="mt-2 min-h-32" required value={reason} onChange={(e) => setReason(e.target.value)} />
      <Button type="submit" className="mt-6" disabled={busy}>{busy ? "Recording…" : "Record decision"}</Button>
      {error && <div className="mt-4"><Note tone="nogo">{error}</Note></div>}
    </form>
  </section>;
}

function Note({ tone, children }: { tone: "nogo"; children: React.ReactNode }) {
  return <p role="alert" className={`border border-${tone} bg-surface px-4 py-3 text-sm text-${tone}`}>{children}</p>;
}

function citedFiles(labels: string[], chunks: Record<string, Chunk>) {
  return [...new Set(labels.map((l) => chunks[l]?.file_name).filter((f): f is string => !!f))];
}
function labelFor(p?: string) { return p && p in PERSPECTIVE_LABELS ? PERSPECTIVE_LABELS[p as Perspective] : p || "—"; }
function formatDate(v: string) { return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric" }).format(new Date(v)); }
