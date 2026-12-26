import { chemicalMessage } from "./labelSafety";
import {
  blockingReasonsFor,
  insufficientDataScore,
  type WorkerScore,
} from "./scoring";
import type { RuleMatch } from "./ingredientRules";
import type { WorkerChemicalResult } from "./chemicalAnalysis";

const MIN_TEXT_LENGTH = 10;

// Model-extracted measurements alone cannot establish a safety score.
export function scoreChemicalComposition(
  text: string,
  ocrConfidence: number,
  analysis: WorkerChemicalResult,
  options?: {
    extractionConfidence?: number;
    lowConfidenceReason?: string | null;
    ruleMatches?: RuleMatch[];
  },
): WorkerScore {
  const lowConfidenceReason = options?.lowConfidenceReason ?? null;

  const confidence = Math.min(
    ocrConfidence,
    options?.extractionConfidence ?? 1,
    analysis.confidence,
  );

  const blockingReasons = blockingReasonsFor({
    text,
    minTextLength: MIN_TEXT_LENGTH,
    shortTextReason: "Δεν υπάρχει επαρκής χημική ανάλυση.",
    ocrConfidence,
    findingCount: analysis.chemicalFindings.length,
    noFindingsReason:
      "Δεν εντοπίστηκαν αξιολογήσιμες συγκεντρώσεις στοιχείων/ενώσεων.",
  });

  if (blockingReasons.length > 0) {
    return insufficientDataScore({
      confidence,
      lowConfidenceReason,
      blockingReasons,
      modelReasons: analysis.insufficientDataReasons,
    });
  }

  return insufficientDataScore({
    confidence, lowConfidenceReason, blockingReasons: [chemicalMessage],
    modelReasons: [],
  });
}
