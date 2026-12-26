import { CheckCircle2, AlertTriangle } from "lucide-react";
import type { ExecutiveSummary } from "../types";
import { usableCopyLines } from "../../worker/copyQuality";

export default function ExecutiveSummaryCard(props: {
  summary: ExecutiveSummary;
}) {
  const { summary } = props;
  // Old records can still hold broken or empty-sounding lines from a model.
  const highlights = usableCopyLines(summary.highlights);
  const watchOutFor = usableCopyLines(summary.watchOutFor);

  return (
    <section className="rounded-3xl border border-slate-800 bg-slate-900 shadow-sm p-4">
      <div className="flex flex-col gap-1">
        <h2 className="font-bold">Με μια ματιά</h2>
        <span className="text-sm font-semibold text-emerald-300">
          {summary.overallVerdict}
        </span>
      </div>

      {highlights.length > 0 && (
        <ul className="mt-4 space-y-2 text-sm leading-6 text-slate-300">
          {highlights.map((highlight) => (
            <li key={highlight} className="flex items-start gap-2">
              <CheckCircle2
                size={16}
                className="mt-0.5 shrink-0 text-emerald-300"
              />
              <span>{highlight}</span>
            </li>
          ))}
        </ul>
      )}

      {watchOutFor.length > 0 && (
        <ul className="mt-2 space-y-2 text-sm leading-6 text-slate-300">
          {watchOutFor.map((item) => (
            <li key={item} className="flex items-start gap-2">
              <AlertTriangle
                size={16}
                className="mt-0.5 shrink-0 text-amber-300"
              />
              <span>{item}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
