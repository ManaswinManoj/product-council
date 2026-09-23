import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/_authenticated/evaluations/$id")({ head: () => ({ meta: [
  { title: "Evaluation brief — Product Intelligence OS" }, { name: "description", content: "Review an evidence-backed feature decision brief." }, { property: "og:title", content: "Evaluation brief — Product Intelligence OS" }, { property: "og:description", content: "Review an evidence-backed feature decision brief." }, { property: "og:type", content: "article" }, { name: "twitter:card", content: "summary_large_image" },
] }), component: EvaluationBrief });
function EvaluationBrief() { return <><p className="text-xs uppercase tracking-[0.08em] text-ink-2">Decision brief</p><h1 className="mt-3 font-display text-[40px] leading-none">Evaluation</h1></>; }