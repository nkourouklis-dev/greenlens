/**
 * From a readable ingredient list to everything the result screen shows.
 *
 * One function for a live scan and for a recompute of a stored product, so
 * "same label, same result" holds for the number *and* for the words beside
 * it: allergens, cards, verdict and cautions. No model takes part.
 */
import type { WorkerAnalysisResult } from "./analysis";
import {
  classifyAllergenFindings,
  withoutAllergenOnlyItems,
  withoutContradictedFreeFromClaims,
  type AllergenNotice,
} from "./allergens";
import type { AlcoholInfo } from "./alcohol";
import { buildDeterministicAnalysis } from "./deterministicAnalysis";
import {
  addedSugarFrom,
  evaluateNutrition,
  scoreForProductType,
  sweetenerFrom,
  type FoodWorkerScore,
} from "./foodScore";
import type { D1Like } from "./ingredientKnowledge";
import {
  buildExecutiveSummary,
  buildIngredientInsights,
  groundIngredientFindings,
  type ExecutiveSummary,
  type IngredientInsight,
} from "./ingredientInsights";
import {
  loadScoringRules,
  matchScoringRules,
  productRules,
  type RuleMatch,
} from "./ingredientRules";
import { cleanIngredientText } from "./ingredientText";
import { applyClaims, type LabelClaims } from "./labelClaims";
import { labelWarnings, separateTraces } from "./labelSafety";
import type { NutritionEvidence } from "./nutritionFacts";
import { buildDeterministicNutrition } from "./nutritionFindings";
import { scoreInterpretation, type ScoreNotice } from "./scoring";
import { withScoreExplanation } from "./scoreExplanation";

export interface InterpretedIngredients {
  result: WorkerAnalysisResult;
  ruleMatches: RuleMatch[];
  score: FoodWorkerScore;
  ingredientInsights: IngredientInsight[];
  executiveSummary: ExecutiveSummary;
  allergenNotice: AllergenNotice | null;
  labelClaims: LabelClaims;
}

export async function interpretIngredients(
  db: D1Like,
  input: {
    /** The cleaned list the score is computed from. */
    scoredText: string;
    /** The list the cards are named after; may still carry noise. */
    findingsText: string;
    /** Every photo's text: allergen statements and claims can be on any. */
    labelTexts: string[];
    productType: WorkerAnalysisResult["productType"];
    ocrConfidence: number;
    extractionConfidence: number;
    nutrition: NutritionEvidence | null;
    alcohol: AlcoholInfo | null;
    notices: ScoreNotice[];
  },
): Promise<InterpretedIngredients> {
  const ruleSet = await loadScoringRules(db);

  const ruleMatches = productRules(
    matchScoringRules(input.scoredText, ruleSet),
    input.productType,
  );

  const result = await buildDeterministicAnalysis({
    ingredientText: separateTraces(cleanIngredientText(input.findingsText)).ingredients,
    ruleMatches,
    productType: input.productType,
    confidence: input.ocrConfidence,
    db,
  });

  // Declared allergens are information, not faults: they leave the findings
  // before scoring and come back as one notice.
  result.ingredientFindings = classifyAllergenFindings(
    result.ingredientFindings,
    (finding) => finding.ingredientName,
    result.potentialAllergens,
  ).findings;

  const { claims: labelClaims, notice: allergenNotice } = labelWarnings(
    input.scoredText,
    input.labelTexts,
    input.productType === "cosmetic",
  );

  result.potentialAllergens = allergenNotice?.labels ?? [];
  result.attentionItems = withoutAllergenOnlyItems(result.attentionItems);
  result.positives = withoutContradictedFreeFromClaims(
    result.positives,
    allergenNotice?.keys ?? [],
  );

  result.ingredientFindings = await groundIngredientFindings(
    result.ingredientFindings,
    db,
  );

  const graded = evaluateNutrition(input.nutrition, null).evaluation !== null;

  // The ingredient half on its own: alcohol is charged once, in the blend,
  // and graded nutrition stands in for the added-sugar and salt rules.
  const ingredientScore = scoreInterpretation(
    input.scoredText,
    input.ocrConfidence,
    result,
    {
      extractionConfidence: input.extractionConfidence,
      lowConfidenceReason: null,
      ruleMatches,
      nutritionCoversSugarSalt: graded,
    },
  );

  // A list that could not be scored stays unscored: nutrition from a database
  // must not rescue a photo whose content was not there.
  const score: FoodWorkerScore =
    ingredientScore.score === null
      ? ingredientScore
      : scoreForProductType(input.productType, {
          ingredientScore,
          nutrition: input.nutrition,
          nonNutritiveSweetener: sweetenerFrom(ruleMatches),
          addedSugar: addedSugarFrom(ruleMatches, input.scoredText),
          ingredientText: input.scoredText,
          alcohol: input.alcohol,
          notices: graded ? [] : input.notices,
        });

  const ingredientInsights = await buildIngredientInsights(
    result,
    score,
    db,
    ruleMatches,
  );

  const written = buildExecutiveSummary(result, score, ingredientInsights);

  // Parabens and sulfates are a cosmetics question; a food's positives come
  // from its nutrition table.
  if (input.productType !== "cosmetic") {
    written.highlights = graded
      ? buildDeterministicNutrition(input.nutrition, "", 1).positives
      : [];
  }

  const executiveSummary = applyClaims(
    withScoreExplanation(written, score),
    labelClaims,
  );

  return {
    result,
    ruleMatches,
    score,
    ingredientInsights,
    executiveSummary,
    allergenNotice,
    labelClaims,
  };
}
