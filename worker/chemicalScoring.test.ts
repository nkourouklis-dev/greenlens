import assert from "node:assert/strict";
import test from "node:test";
import {
  scoreChemicalComposition,
} from "./chemicalScoring";
import { scoringVersion } from "./scoring";
import type { WorkerChemicalResult } from "./chemicalAnalysis";

const validText = "Ca 80 mg/L, Mg 20 mg/L, Na 15 mg/L, NO3 12 mg/L, pH 7.4";

const base: WorkerChemicalResult = {
  sourceType: "drinking_water",
  summary: "Επιβεβαιωμένη χημική ανάλυση.",
  positives: [],
  attentionItems: [],
  chemicalFindings: [],
  insufficientDataReasons: [],
  confidence: 0.9,
};

const attentionFinding = {
  substance: "Νιτρικά",
  normalizedName: "nitrate",
  concentration: "80 mg/L",
  referenceLimit: "≤ 50 mg/L (EU 2020/2184)",
  severity: "attention" as const,
  title: "x",
  explanation: "x",
  evidenceType: "label" as const,
  sourceName: null,
  sourceUrl: null,
  confidence: 0.9,
};

test("returns null score for empty text", () =>
  assert.equal(scoreChemicalComposition("", 0.9, base).score, null));

test("returns null score for short text", () =>
  assert.equal(scoreChemicalComposition("x", 0.9, base).score, null));

test("returns null score without findings", () =>
  assert.equal(
    scoreChemicalComposition(validText, 0.9, base).score,
    null,
  ));

test("returns null score for very low confidence", () =>
  assert.equal(
    scoreChemicalComposition(validText, 0.2, {
      ...base,
      chemicalFindings: [attentionFinding],
    }).score,
    null,
  ));

for (const severity of ["positive", "info", "attention", "high_attention"] as const) {
  test("chemistry is ungraded regardless of model severity: " + severity, () => {
    const result = scoreChemicalComposition(validText, 0.9, {
      ...base, chemicalFindings: [{ ...attentionFinding, severity }],
    });
    assert.equal(result.score, null);
    assert.deepEqual(result.deductions, []);
    assert.deepEqual(result.bonuses, []);
    assert.match(result.insufficientDataReasons.join(" "), /δεν βαθμολογείται/);
  });
}

test("returns the scoring version", () =>
  assert.equal(
    scoreChemicalComposition(validText, 0.9, {
      ...base,
      chemicalFindings: [attentionFinding],
    }).scoringVersion,
    scoringVersion,
  ));
