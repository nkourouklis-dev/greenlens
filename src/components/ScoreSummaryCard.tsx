import { ChevronRight } from "lucide-react";
import type { ScoreBreakdown } from "../types";
import { bandForScore } from "../../worker/scoringVersion";
import { scoreBandMeta } from "../utils/scoreBand";

const CARD_BY_BAND: Record<ScoreBreakdown["band"], string> = {
  excellent: "bg-gradient-to-br from-[#064e3b] to-[#076748]",
  good: "bg-gradient-to-br from-[#14532d] to-[#22723e]",
  moderate: "bg-gradient-to-br from-[#92590f] to-[#905510]",
  attention: "bg-gradient-to-br from-[#9a3c0e] to-[#a94712]",
  high_attention: "bg-gradient-to-br from-[#8f1f1a] to-[#af332c]",
  insufficient_data: "bg-gradient-to-br from-[#475569] to-[#7c8aa0]",
};

const RING_R = 42;
const RING_LEN = 2 * Math.PI * RING_R;

export interface SubScore {
  label: string;
  value: number;
  weight: number;
}

export function subScoresFor(
  score: ScoreBreakdown,
): SubScore[] {
  const composition = score.composition;

  if (score.score === null || !composition) {
    return [];
  }

  const bars: SubScore[] = [];

  // A plain water has no nutrition to speak of; its grade is not a bar.
  if (composition.nutrition && score.nutritionEvaluation?.category !== "water") {
    bars.push({ label: "Θρεπτικά", value: composition.nutrition.score, weight: composition.nutrition.weight });
  }

  if (composition.ingredients) {
    bars.push({ label: "Συστατικά", value: composition.ingredients.score, weight: composition.ingredients.weight });
  }

  return bars;
}

export default function ScoreSummaryCard(props: {
  score: ScoreBreakdown;
  bars: SubScore[];
  counts: { clean: number; caution: number };
  warnings: React.ReactNode;
  analysedCount: number;
  /** Set when half of the label is missing, so the number is capped. */
  partialNote?: string | null;
  detailsOpen: boolean;
  onToggleDetails: () => void;
}) {
  const { score, bars, counts } = props;

  if (score.score === null) {
    return null;
  }

  const meta = scoreBandMeta[score.band];

  return (
    <section>
      <div
        className={`relative overflow-hidden rounded-3xl px-4 py-4 text-white shadow-lg ${CARD_BY_BAND[score.band]}`}
      >
        <div
          aria-hidden
          className="gl-drift pointer-events-none absolute -right-10 -top-14 h-44 w-44 rounded-full bg-white/20 blur-3xl"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 opacity-[0.08]"
          style={{
            backgroundImage: "radial-gradient(circle, #fff 1px, transparent 1px)",
            backgroundSize: "22px 22px",
          }}
        />

        <div className="relative flex items-center gap-4">
          <div
            className="relative h-[5.75rem] w-[5.75rem] shrink-0"
            role="img"
            aria-label={`Βαθμολογία ${score.score} στα 100`}
          >
            <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90">
              <circle cx="50" cy="50" r={RING_R} fill="none" stroke="rgb(255 255 255 / 0.25)" strokeWidth="9" />
              <circle
                cx="50"
                cy="50"
                r={RING_R}
                fill="none"
                stroke="#fff"
                strokeWidth="9"
                strokeLinecap="round"
                strokeDasharray={RING_LEN}
                className="gl-ring-fill"
                style={
                  {
                    "--ring-len": RING_LEN,
                    "--ring-to": RING_LEN * (1 - score.score / 100),
                    strokeDashoffset: RING_LEN * (1 - score.score / 100),
                  } as React.CSSProperties
                }
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <strong className="text-4xl font-extrabold leading-none">
                {score.score}
              </strong>
              <span className="mt-0.5 text-[11px] font-semibold text-white/70">
                /100
              </span>
            </div>
          </div>

          <div className="min-w-0">
            <p className="text-xl font-extrabold leading-tight">
              {meta.label}
            </p>

            <p className="mt-1 text-sm leading-5 text-white/85">
              Βαθμολογία GreenLens
            </p>

            {props.partialNote && (
              <p className="mt-2 rounded-xl bg-black/20 px-2.5 py-1.5 text-xs font-semibold leading-4">
                {props.partialNote}
              </p>
            )}
          </div>
        </div>
      </div>

      {props.warnings}
      {(counts.clean > 0 || counts.caution > 0) && <div className="mt-3 flex flex-wrap gap-2">
        {counts.clean > 0 && (
          <Chip dot="bg-[#2f6b4e]" text={`${counts.clean} χωρίς επισήμανση`} />
        )}

        {counts.caution > 0 && (
          <Chip dot="bg-[#c58a1b]" text={`${counts.caution} για προσοχή`} />
        )}

      </div>}

      {props.analysedCount > 0 && (
        <p className="mt-2 px-1 text-xs text-slate-400">
          {props.analysedCount} αναλύθηκαν
        </p>
      )}

      <div className="mt-3 rounded-3xl border border-slate-800 bg-slate-900 p-4 shadow-sm">
        {bars.length > 0 && (
          <ul className="space-y-3">
            {bars.map((bar) => (
              <li key={bar.label} className="flex items-center gap-3">
                <span className="w-[7.5rem] shrink-0 text-sm text-slate-300">
                  {bar.label}
                  {bars.length > 1 && Number.isFinite(bar.weight) && (
                    <span className="ml-1 text-xs tabular-nums text-ink-faint">{Math.round(bar.weight * 100)}%</span>
                  )}
                </span>

                <span className="h-2 min-w-0 flex-1 overflow-hidden rounded-full bg-[#e8dfd3]">
                  <span
                    className={`block h-full rounded-full ${scoreBandMeta[bandForScore(bar.value)].dotClass}`}
                    style={{ width: `${bar.value}%` }}
                  />
                </span>

                <span
                  className={`w-8 shrink-0 text-right text-sm font-bold ${scoreBandMeta[bandForScore(bar.value)].vividTextClass}`}
                >
                  {bar.value}
                </span>
              </li>
            ))}
          </ul>
        )}

        <button
          type="button"
          aria-expanded={props.detailsOpen}
          onClick={props.onToggleDetails}
          className={`flex min-h-11 w-full items-center justify-between gap-2 text-left text-sm font-semibold text-slate-300 ${
            bars.length > 0 ? "mt-4 border-t border-slate-800 pt-3" : ""
          }`}
        >
          Πώς βγήκε ο βαθμός
          <ChevronRight
            size={18}
            className={`shrink-0 transition-transform ${props.detailsOpen ? "rotate-90" : ""}`}
          />
        </button>
      </div>
    </section>
  );
}

function Chip(props: { dot: string; text: string }) {
  return (
    <span className="inline-flex items-center gap-2 rounded-full border border-slate-800 bg-slate-900 px-3 py-1.5 text-sm font-semibold text-ink shadow-sm">
      <span className={`h-2 w-2 rounded-full ${props.dot}`} />
      {props.text}
    </span>
  );
}
