import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated/new")({ validateSearch: (search: Record<string, unknown>) => ({ id: typeof search["id"] === "string" ? search["id"] : undefined }), head: () => ({ meta: [
  { title: "Commission a brief — Product Intelligence OS" }, { name: "description", content: "Commission a new evidence-backed feature decision brief." }, { property: "og:title", content: "Commission a brief — Product Intelligence OS" }, { property: "og:description", content: "Commission a new evidence-backed feature decision brief." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" },
] }), component: NewBrief });

type Step = 1 | 2 | 3;
type Category = "customer" | "business" | "engineering" | "security" | "compliance" | "dependencies";
type Proposal = { feature_title: string; problem: string; target_users: string; hypothesis: string; decision_needed: string; prepared_for: string };
type EvidenceItem = { id: string; category: Category; file_name: string; storage_path: string | null; mime_type: string | null; source_type: "file" | "text"; text_content: string | null };

const EMPTY_PROPOSAL: Proposal = { feature_title: "", problem: "", target_users: "", hypothesis: "", decision_needed: "", prepared_for: "" };
const CATEGORIES: { key: Category; name: string; description: string }[] = [
  { key: "customer", name: "Customer", description: "Feedback, interviews, tickets, surveys." },
  { key: "business", name: "Business", description: "Revenue, deals, churn, strategy." },
  { key: "engineering", name: "Engineering", description: "Architecture, specs, estimates." },
  { key: "security", name: "Security", description: "Policies, threat models, reviews." },
  { key: "compliance", name: "Compliance", description: "Regulations, legal guidance, audits." },
  { key: "dependencies", name: "Dependencies", description: "Roadmaps, other teams, vendors, APIs." },
];

function NewBrief() {
  const { id: searchId } = Route.useSearch();
  const navigate = useNavigate();
  const [step, setStep] = useState<Step>(1);
  const [evaluationId, setEvaluationId] = useState(searchId);
  const [proposal, setProposal] = useState<Proposal>(EMPTY_PROPOSAL);
  const [evidence, setEvidence] = useState<EvidenceItem[]>([]);
  const [pasteCategory, setPasteCategory] = useState<Category | null>(null);
  const [pasteTitle, setPasteTitle] = useState("");
  const [pasteContent, setPasteContent] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!searchId) return;
    const draftId = searchId;
    let current = true;
    async function loadDraft() {
      setBusy(true);
      const [{ data: evaluation, error: evaluationError }, { data: files, error: filesError }] = await Promise.all([
        supabase.from("evaluations" as never).select("feature_title,problem,target_users,hypothesis,decision_needed,prepared_for").eq("id", draftId).single(),
        supabase.from("evidence_files" as never).select("id,category,file_name,storage_path,mime_type,source_type,text_content").eq("evaluation_id", draftId).order("created_at"),
      ]);
      if (!current) return;
      if (evaluationError) setError(evaluationError.message);
      else setProposal(evaluation as unknown as Proposal);
      if (!filesError) setEvidence((files ?? []) as unknown as EvidenceItem[]);
      setBusy(false);
    }
    loadDraft();
    return () => { current = false; };
  }, [searchId]);

  function updateProposal(field: keyof Proposal, value: string) { setProposal((current) => ({ ...current, [field]: value })); }

  async function saveProposal(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError("");
    const { data: authData, error: authError } = await supabase.auth.getUser();
    if (authError || !authData.user) { setError("Your session has expired. Please sign in again."); setBusy(false); return; }
    if (evaluationId) {
      const { error: updateError } = await supabase.from("evaluations" as never).update({ ...proposal, status: "draft" } as never).eq("id", evaluationId);
      if (updateError) { setError(updateError.message); setBusy(false); return; }
    } else {
      const { data, error: insertError } = await supabase.from("evaluations" as never).insert({ ...proposal, status: "draft", user_id: authData.user.id } as never).select("id").single();
      if (insertError) { setError(insertError.message); setBusy(false); return; }
      const newId = (data as unknown as { id: string }).id;
      setEvaluationId(newId);
      navigate({ to: "/new", search: { id: newId }, replace: true });
    }
    setStep(2); setBusy(false);
  }

  async function uploadFile(category: Category, file: File) {
    if (!evaluationId) return;
    if (file.size > 10 * 1024 * 1024) { setError("Files must be 10 MB or smaller."); return; }
    const extension = file.name.split(".").pop()?.toLowerCase();
    if (!extension || !["pdf", "txt", "csv", "md"].includes(extension)) { setError("Choose a PDF, TXT, CSV or MD file."); return; }
    setBusy(true); setError("");
    const { data: authData } = await supabase.auth.getUser();
    if (!authData.user) { setError("Your session has expired. Please sign in again."); setBusy(false); return; }
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]+/g, "-");
    const path = `${authData.user.id}/${evaluationId}/${Date.now()}-${safeName}`;
    const { error: uploadError } = await supabase.storage.from("evidence").upload(path, file, { contentType: file.type || "application/octet-stream" });
    if (uploadError) { setError(uploadError.message); setBusy(false); return; }
    const { data, error: insertError } = await supabase.from("evidence_files" as never).insert({ evaluation_id: evaluationId, category, file_name: file.name, storage_path: path, mime_type: file.type || null, source_type: "file" } as never).select("id,category,file_name,storage_path,mime_type,source_type,text_content").single();
    if (insertError) { await supabase.storage.from("evidence").remove([path]); setError(insertError.message); setBusy(false); return; }
    setEvidence((current) => [...current, data as unknown as EvidenceItem]); setBusy(false);
  }

  async function saveText(category: Category) {
    if (!evaluationId || !pasteTitle.trim() || !pasteContent.trim()) return;
    setBusy(true); setError("");
    const { data, error: insertError } = await supabase.from("evidence_files" as never).insert({ evaluation_id: evaluationId, category, file_name: pasteTitle.trim(), text_content: pasteContent.trim(), source_type: "text" } as never).select("id,category,file_name,storage_path,mime_type,source_type,text_content").single();
    if (insertError) { setError(insertError.message); setBusy(false); return; }
    setEvidence((current) => [...current, data as unknown as EvidenceItem]); setPasteCategory(null); setPasteTitle(""); setPasteContent(""); setBusy(false);
  }

  async function removeItem(item: EvidenceItem) {
    setBusy(true); setError("");
    if (item.source_type === "file" && item.storage_path) {
      const { error: storageError } = await supabase.storage.from("evidence").remove([item.storage_path]);
      if (storageError) { setError(storageError.message); setBusy(false); return; }
    }
    const { error: deleteError } = await supabase.from("evidence_files" as never).delete().eq("id", item.id);
    if (deleteError) setError(deleteError.message); else setEvidence((current) => current.filter((entry) => entry.id !== item.id));
    setBusy(false);
  }

  async function commission() {
    if (!evaluationId) return;
    setBusy(true); setError("");
    const { error: invokeError } = await supabase.functions.invoke("start-evaluation", { body: { evaluation_id: evaluationId } });
    if (invokeError) { setError(invokeError.message); setBusy(false); return; }
    navigate({ to: "/evaluations/$id", params: { id: evaluationId } });
  }

  return <div className={step === 2 ? "mx-auto max-w-[1040px]" : "mx-auto max-w-[720px]"}>
    <StepIndicator step={step} />
    {step === 1 && <ProposalStep proposal={proposal} busy={busy} error={error} onChange={updateProposal} onSubmit={saveProposal} />}
    {step === 2 && <EvidenceStep evidence={evidence} pasteCategory={pasteCategory} pasteTitle={pasteTitle} pasteContent={pasteContent} busy={busy} error={error} onUpload={uploadFile} onOpenPaste={setPasteCategory} onTitle={setPasteTitle} onContent={setPasteContent} onSaveText={saveText} onCancelPaste={() => { setPasteCategory(null); setPasteTitle(""); setPasteContent(""); }} onRemove={removeItem} onBack={() => setStep(1)} onContinue={() => setStep(3)} />}
    {step === 3 && <ReviewStep proposal={proposal} evidence={evidence} busy={busy} error={error} onBack={() => setStep(2)} onCommission={commission} />}
  </div>;
}

function StepIndicator({ step }: { step: Step }) {
  return <ol className="mb-12 flex items-center text-xs uppercase tracking-[0.08em]" aria-label={`Step ${step} of 3`}>
    {["Proposal", "Evidence", "Review"].map((label, index) => <li key={label} className="contents"><span className={step === index + 1 ? "text-ink" : "text-ink-3"}>0{index + 1} {label}</span>{index < 2 && <span className="mx-4 h-px flex-1 bg-rule" aria-hidden="true" />}</li>)}
  </ol>;
}

function ProposalStep({ proposal, busy, error, onChange, onSubmit }: { proposal: Proposal; busy: boolean; error: string; onChange: (field: keyof Proposal, value: string) => void; onSubmit: (event: FormEvent) => void }) {
  const fields: { key: keyof Proposal; label: string; textarea?: boolean; required?: boolean; placeholder?: string }[] = [
    { key: "feature_title", label: "Feature title", required: true }, { key: "problem", label: "Problem to solve", textarea: true, required: true },
    { key: "target_users", label: "Target users" }, { key: "hypothesis", label: "Hypothesis", placeholder: "We believe that … will result in …" },
    { key: "decision_needed", label: "Decision needed", placeholder: "Approve for the Q1 roadmap" }, { key: "prepared_for", label: "Prepared for", placeholder: "CPO · Leadership review" },
  ];
  return <section><p className="text-xs uppercase tracking-[0.08em] text-ink-2">Step 01</p><h1 className="mt-3 font-display text-[40px] leading-none">Proposal</h1><form className="mt-10 space-y-6" onSubmit={onSubmit}>{fields.map((field) => <div key={field.key}><Label htmlFor={field.key} className="text-xs uppercase tracking-[0.08em] text-ink-2">{field.label}{field.required ? " *" : ""}</Label>{field.textarea ? <Textarea id={field.key} required={field.required} value={proposal[field.key]} onChange={(event) => onChange(field.key, event.target.value)} className="mt-2 min-h-32" /> : <Input id={field.key} required={field.required} placeholder={field.placeholder} value={proposal[field.key]} onChange={(event) => onChange(field.key, event.target.value)} className="mt-2" />}</div>)}{error && <ErrorNote message={error} />}<div className="border-t border-rule pt-6 text-right"><Button disabled={busy}>{busy ? "Saving…" : "Continue"}</Button></div></form></section>;
}

type EvidenceStepProps = { evidence: EvidenceItem[]; pasteCategory: Category | null; pasteTitle: string; pasteContent: string; busy: boolean; error: string; onUpload: (category: Category, file: File) => void; onOpenPaste: (category: Category) => void; onTitle: (value: string) => void; onContent: (value: string) => void; onSaveText: (category: Category) => void; onCancelPaste: () => void; onRemove: (item: EvidenceItem) => void; onBack: () => void; onContinue: () => void };

function EvidenceStep(props: EvidenceStepProps) {
  const covered = CATEGORIES.filter((category) => props.evidence.some((item) => item.category === category.key)).length;
  return <section><p className="text-xs uppercase tracking-[0.08em] text-ink-2">Step 02</p><h1 className="mt-3 font-display text-[40px] leading-none">Evidence</h1><div className="mt-10 grid gap-12 md:grid-cols-[minmax(0,1fr)_240px]"><div className="border-t border-rule">{CATEGORIES.map((category) => <EvidenceCategory key={category.key} category={category} items={props.evidence.filter((item) => item.category === category.key)} {...props} />)}{props.error && <div className="mt-6"><ErrorNote message={props.error} /></div>}<div className="mt-8 flex justify-between border-t border-rule pt-6"><Button variant="link" onClick={props.onBack}>Back</Button><Button onClick={props.onContinue} disabled={props.busy}>Continue</Button></div></div><aside className="h-fit border-t border-rule pt-5 md:sticky md:top-10"><h2 className="font-display text-[22px]">Evidence coverage</h2><div className="mt-5 space-y-3">{CATEGORIES.map((category) => { const hasEvidence = props.evidence.some((item) => item.category === category.key); return <div key={category.key} className="flex items-center gap-3 text-sm text-ink-2"><span className={`size-2 border ${hasEvidence ? "border-accent bg-accent" : "border-rule-strong"}`} aria-hidden="true" /><span>{category.name}</span><span className="sr-only">{hasEvidence ? "has evidence" : "has no evidence"}</span></div>; })}</div><p className="mt-6 border-t border-rule pt-5 text-sm text-ink">{covered} of 6 perspectives have evidence</p>{covered < 6 && <p className="mt-3 text-sm leading-5 text-conditions">Perspectives without evidence will be recorded as gaps in the brief.</p>}</aside></div></section>;
}

function EvidenceCategory({ category, items, pasteCategory, pasteTitle, pasteContent, busy, onUpload, onOpenPaste, onTitle, onContent, onSaveText, onCancelPaste, onRemove }: { category: (typeof CATEGORIES)[number]; items: EvidenceItem[] } & EvidenceStepProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  return <div className="border-b border-rule py-6"><div className="flex items-start justify-between gap-5"><div><div className="flex items-baseline gap-3"><h2 className="font-display text-xl">{category.name}</h2><span className="font-mono text-xs text-ink-3">{items.length}</span></div><p className="mt-1 text-sm text-ink-2">{category.description}</p></div><div className="flex shrink-0 gap-4"><input ref={inputRef} className="sr-only" type="file" accept=".pdf,.txt,.csv,.md" onChange={(event) => { const file = event.target.files?.[0]; if (file) onUpload(category.key, file); event.target.value = ""; }} /><Button type="button" variant="link" className="h-auto p-0 text-xs" disabled={busy} onClick={() => inputRef.current?.click()}>Upload file</Button><Button type="button" variant="link" className="h-auto p-0 text-xs" disabled={busy} onClick={() => onOpenPaste(category.key)}>Paste text</Button></div></div>
    {items.length > 0 && <ul className="mt-5">{items.map((item) => <li key={item.id} className="flex min-h-10 items-center gap-3 border-t border-rule py-2 text-sm"><span className="min-w-0 flex-1 truncate">{item.file_name}</span><span className="font-mono text-xs text-ink-3">{item.source_type === "text" ? "TEXT" : item.file_name.split(".").pop()?.toUpperCase() ?? "FILE"}</span><Button type="button" variant="link" className="h-auto p-0 text-xs" disabled={busy} onClick={() => onRemove(item)}>Remove</Button></li>)}</ul>}
    {pasteCategory === category.key && <div className="mt-5 border border-rule bg-surface p-5"><div><Label htmlFor={`title-${category.key}`} className="text-xs uppercase tracking-[0.08em] text-ink-2">Title</Label><Input id={`title-${category.key}`} className="mt-2" value={pasteTitle} onChange={(event) => onTitle(event.target.value)} /></div><div className="mt-4"><Label htmlFor={`content-${category.key}`} className="text-xs uppercase tracking-[0.08em] text-ink-2">Text</Label><Textarea id={`content-${category.key}`} className="mt-2 min-h-40" value={pasteContent} onChange={(event) => onContent(event.target.value)} /></div><div className="mt-4 flex justify-end gap-4"><Button variant="link" type="button" onClick={onCancelPaste}>Cancel</Button><Button type="button" disabled={busy || !pasteTitle.trim() || !pasteContent.trim()} onClick={() => onSaveText(category.key)}>Save evidence</Button></div></div>}
  </div>;
}

function ReviewStep({ proposal, evidence, busy, error, onBack, onCommission }: { proposal: Proposal; evidence: EvidenceItem[]; busy: boolean; error: string; onBack: () => void; onCommission: () => void }) {
  return <section><p className="text-xs uppercase tracking-[0.08em] text-ink-2">Step 03</p><h1 className="mt-3 font-display text-[40px] leading-none">Review</h1><article className="mt-10 border-y border-rule py-10"><p className="text-xs uppercase tracking-[0.08em] text-ink-2">Proposal</p><h2 className="mt-3 font-display text-[28px] leading-tight">{proposal.feature_title}</h2><ReviewField title="Problem to solve" value={proposal.problem} />{proposal.target_users && <ReviewField title="Target users" value={proposal.target_users} />}{proposal.hypothesis && <ReviewField title="Hypothesis" value={proposal.hypothesis} />}{proposal.decision_needed && <ReviewField title="Decision needed" value={proposal.decision_needed} />}{proposal.prepared_for && <ReviewField title="Prepared for" value={proposal.prepared_for} />}</article><section className="py-10"><p className="text-xs uppercase tracking-[0.08em] text-ink-2">Evidence</p>{CATEGORIES.filter((category) => evidence.some((item) => item.category === category.key)).map((category) => <div key={category.key} className="mt-7 border-t border-rule pt-5"><h3 className="font-display text-xl">{category.name}</h3><ul className="mt-3 space-y-2">{evidence.filter((item) => item.category === category.key).map((item) => <li key={item.id} className="flex justify-between gap-4 text-sm"><span>{item.file_name}</span><span className="font-mono text-xs text-ink-3">{item.source_type === "text" ? "TEXT" : item.file_name.split(".").pop()?.toUpperCase()}</span></li>)}</ul></div>)}{evidence.length === 0 && <p className="mt-4 text-sm text-ink-2">No evidence attached.</p>}</section>{error && <ErrorNote message={error} />}<div className="flex justify-between border-t border-rule pt-6"><Button variant="link" onClick={onBack}>Back</Button><Button onClick={onCommission} disabled={busy}>{busy ? "Submitting…" : "Commission brief"}</Button></div></section>;
}

function ReviewField({ title, value }: { title: string; value: string }) { return <section className="mt-8"><h3 className="font-display text-lg">{title}</h3><p className="mt-2 whitespace-pre-wrap text-base leading-7 text-ink-2">{value}</p></section>; }
function ErrorNote({ message }: { message: string }) { return <p role="alert" className="border border-nogo bg-surface px-4 py-3 text-sm text-nogo">{message}</p>; }