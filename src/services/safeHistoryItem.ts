import { bandForScore } from "../../worker/scoringVersion";
import { invalidResultReason, labelWarnings, reconcileWarnings } from "../../worker/labelSafety";
import type { ScanHistoryItem } from "../types";

// Older scans can be opened offline before the first catalogue refresh.
export function safeHistoryItem(item: ScanHistoryItem): ScanHistoryItem {
  const record = item.analysis;
  if (!record?.score) return item;
  const source = record.confirmedIngredientText || item.userCorrectedText || item.ocrRawText || "";
  const reason = invalidResultReason(record.contentCategory ?? "ingredients", record.productType ?? "unknown",
    [item.productName, source].join(" "), record.score.score, !!record.score.nutritionEvaluation);
  const legacy = record.allergenNotice?.traceLabels === undefined;
  const warnings = legacy && source && (record.contentCategory ?? "ingredients") === "ingredients"
    ? labelWarnings(source, [source, ...(item.extraLabelTexts ?? [])], record.productType === "cosmetic").notice
    : null;
  const band = record.score.score == null ? "insufficient_data" : bandForScore(record.score.score);
  if (!reason && !warnings && record.score.band === band) return item;
  return { ...item, analysis: {
    ...record,
    allergenNotice: reconcileWarnings(warnings, record.allergenNotice, record.productType === "cosmetic"),
    score: reason ? {
      score: null, band: "insufficient_data", confidence: 0, lowConfidenceReason: null,
      deductions: [], bonuses: [], insufficientDataReasons: [reason], scoringVersion: record.score.scoringVersion,
    } : { ...record.score, band },
  } };
}
