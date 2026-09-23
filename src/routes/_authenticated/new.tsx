import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/_authenticated/new")({ validateSearch: (search: Record<string, unknown>) => ({ id: typeof search["id"] === "string" ? search["id"] : undefined }), head: () => ({ meta: [
  { title: "Commission a brief — Product Intelligence OS" }, { name: "description", content: "Commission a new evidence-backed feature decision brief." }, { property: "og:title", content: "Commission a brief — Product Intelligence OS" }, { property: "og:description", content: "Commission a new evidence-backed feature decision brief." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" },
] }), component: NewBrief });
function NewBrief() { return <><p className="text-xs uppercase tracking-[0.08em] text-ink-2">New evaluation</p><h1 className="mt-3 font-display text-[40px] leading-none">Commission a brief</h1></>; }