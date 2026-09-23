import { confidenceLabel } from "@/lib/product-intelligence";

export function Confidence({ value }: { value: number | null }) {
  if (value == null) return <span className="text-ink-3">—</span>;
  const width = Math.max(0, Math.min(100, value));
  return (
    <div className="flex min-w-40 items-center gap-3" aria-label={`${value}, ${confidenceLabel(value)} confidence`}>
      <span className="w-20 font-mono text-xs text-ink">{value} · {confidenceLabel(value)}</span>
      <span className="h-px w-12 bg-rule" aria-hidden="true"><span className="block h-px bg-accent" style={{ width: `${width}%` }} /></span>
    </div>
  );
}