export type ScanStatus = "known" | "unknown";

/**
 * Label verdict produced by the OCR step. Shared by the OCR result, the
 * scan history record and the analysis request payload.
 */
export type OcrLabelType =
  | "ingredients"
  | "nutrition"
  | "mixed"
  | "unknown";

export interface OcrResult {
  rawText: string;
  confidence: number;
  labelType: OcrLabelType;
  unreadableSegments: string[];
}

export type ProductType =
  | "food"
  | "cosmetic"
  | "unknown";

export type FindingSeverity =
  | "positive"
  | "info"
  | "attention"
  | "high_attention"
  | "unknown";

export interface NormalizedIngredient {
  id: string;
  originalName: string;
  normalizedName: string;
  displayName: string;
  percentage: number | null;
  category:
    | "base"
    | "additive"
    | "preservative"
    | "sweetener"
    | "colorant"
    | "fragrance"
    | "allergen"
    | "other"
    | "unknown";
  aliases: string[];
  confidence: number;
}

export interface IngredientFinding {
  ingredientName: string;
  normalizedName: string;
  severity: FindingSeverity;
  title: string;
  explanation: string;
  evidenceType:
    | "regulatory"
    | "scientific"
    | "label"
    | "none";
  sourceName: string | null;
  sourceUrl: string | null;
  confidence: number;
}

export interface StructuredAnalysis {
  productType: ProductType;
  summary: string;
  positives: string[];
  attentionItems: string[];
  potentialAllergens: string[];
  ingredientFindings: IngredientFinding[];
  insufficientDataReasons: string[];
  confidence: number;
}

export interface ScoreDeduction {
  code: string;
  points: number;
  title: string;
  explanation: string;
  ingredientIds: string[];
  evidenceRequired: boolean;
  evidenceAvailable: boolean;
}

export interface ScoreBonus {
  label: string;
  points: number;
}

/** Context shown beside a score: alcohol, or a label part left out. */
export interface ScoreNotice {
  code: string;
  title: string;
  body: string;
}

/** One line of the Nutri-Score: what was measured and the points it earned. */
export interface NutriScoreComponent {
  key:
    | "energy"
    | "energy_from_saturates"
    | "sugars"
    | "saturates"
    | "saturates_ratio"
    | "salt"
    | "sweeteners"
    | "protein"
    | "fibre"
    | "fruit_veg_legumes";
  side: "negative" | "positive";
  value: number | null;
  points: number;
  /** False for a favourable component the final formula leaves out. */
  counted: boolean;
}

export type NutritionSource = "label" | "openfoodfacts";

/** What the nutrition half of a food's score was graded from. */
export type SugarOrigin =
  | {
      determined: true;
      basis: "no_free_sugar_listed" | "estimated_from_declared_shares";
      intrinsicGrams: number;
      freeGrams: number;
      intrinsicShare: number;
    }
  | { determined: false; reason: string };

export interface NutritionEvaluation {
  source: NutritionSource;
  /** The official Nutri-Score class. */
  grade: "A" | "B" | "C" | "D" | "E";
  /** The class our score was built from (differs when sugars are mostly fruit's). */
  scoredGrade?: "A" | "B" | "C" | "D" | "E";
  sugarOrigin?: SugarOrigin;
  intrinsicSugarWeight?: number;
  fruitVegLegumesFrom?: "openfoodfacts" | "ingredient_list" | null;
  points: number | null;
  category: string;
  components: NutriScoreComponent[];
  /** Favourable nutrients not declared: they earned nothing, and we say so. */
  uncredited: Array<"fibre" | "protein" | "fruit_veg_legumes" | "sweeteners">;
  sugarsBoundedByCarbohydrate: boolean;
}

/** How a food's single score was put together (worker/foodScore.ts). */
export interface ScoreComposition {
  nutrition: {
    score: number;
    weight: number;
    grade: "A" | "B" | "C" | "D" | "E";
    scoredGrade?: "A" | "B" | "C" | "D" | "E";
    source: NutritionSource;
  } | null;
  ingredients: { score: number; weight: number } | null;
  /** The blend, before the partial-evaluation cap and the alcohol row. */
  blended: number;
  cappedFrom: number | null;
  cap: number | null;
}

export interface ScoreBreakdown {
  score: number | null;
  /** Present on foods scored since the Nutri-Score was introduced. */
  composition?: ScoreComposition;
  nutritionEvaluation?: NutritionEvaluation | null;
  band:
    | "excellent"
    | "good"
    | "moderate"
    | "attention"
    | "high_attention"
    | "insufficient_data";
  deductions: ScoreDeduction[];
  bonuses: ScoreBonus[];
  confidence: number;
  /**
   * Set when the ingredient text was accepted on shaky evidence (no
   * heading found, or only via the nutrition-table override) even though a
   * full score is still shown. Null when the reading was solid.
   */
  lowConfidenceReason: string | null;
  insufficientDataReasons: string[];
  /** Absent on records analysed before 2026-09-16. */
  notices?: ScoreNotice[];
  scoringVersion: string;
}

export type IngredientCategory =
  | "preservative"
  | "fragrance"
  | "colorant"
  | "humectant"
  | "surfactant"
  | "emollient"
  | "antioxidant"
  | "active"
  | "other";

export type IngredientRating = "good" | "caution" | "neutral";

export type EvidenceLevel = "high" | "medium" | "low";

export interface IngredientInsight {
  name: string;
  normalizedName: string;
  category: IngredientCategory;
  rating: IngredientRating;
  scoreImpact: number;
  shortDescription: string;
  whyRated: string;
  benefits: string[];
  concerns: string[];
  aliases: string[];
  evidenceLevel: EvidenceLevel;
  evidenceAvailable: boolean;
}

/**
 * The one place declared EU allergens are shown. Presence of these is
 * information for people with an allergy or intolerance, never a score
 * deduction — see worker/allergens.ts for the rule.
 */
export interface AllergenNotice {
  traceLabels?: string[];
  cereals?: string[];
  conflict?: boolean;
  keys: string[];
  labels: string[];
  headline: string;
  note: string;
}

export interface ExecutiveSummary {
  overallVerdict: string;
  safeIngredients: number;
  cautionIngredients: number;
  highImpactIngredients: number;
  highlights: string[];
  watchOutFor: string[];
}

export type ContentCategory =
  | "ingredients"
  | "nutrition"
  | "chemical_composition"
  | "unknown";

export interface NutritionFinding {
  nutrient: string;
  normalizedName: string;
  amount: string | null;
  severity: FindingSeverity;
  title: string;
  explanation: string;
  evidenceType:
    | "regulatory"
    | "scientific"
    | "label"
    | "none";
  sourceName: string | null;
  sourceUrl: string | null;
  confidence: number;
}

export interface StructuredNutritionAnalysis {
  subtype: "human_food" | "pet_food" | "unknown";
  summary: string;
  positives: string[];
  attentionItems: string[];
  nutritionFindings: NutritionFinding[];
  insufficientDataReasons: string[];
  confidence: number;
}

export interface NutritionInsight {
  name: string;
  normalizedName: string;
  amount: string | null;
  rating: IngredientRating;
  scoreImpact: number;
  description: string;
  whyRated: string;
  evidenceLevel: EvidenceLevel;
  evidenceAvailable: boolean;
}

export interface ChemicalFinding {
  substance: string;
  normalizedName: string;
  concentration: string | null;
  referenceLimit: string | null;
  severity: FindingSeverity;
  title: string;
  explanation: string;
  evidenceType:
    | "regulatory"
    | "scientific"
    | "label"
    | "none";
  sourceName: string | null;
  sourceUrl: string | null;
  confidence: number;
}

export interface StructuredChemicalAnalysis {
  sourceType:
    | "drinking_water"
    | "mineral_water"
    | "raw_material"
    | "unknown";
  summary: string;
  positives: string[];
  attentionItems: string[];
  chemicalFindings: ChemicalFinding[];
  insufficientDataReasons: string[];
  confidence: number;
}

export interface ChemicalInsight {
  substance: string;
  normalizedName: string;
  concentration: string | null;
  referenceLimit: string | null;
  rating: IngredientRating;
  scoreImpact: number;
  description: string;
  whyRated: string;
  evidenceLevel: EvidenceLevel;
  evidenceAvailable: boolean;
}

export interface ProductAnalysisRecord {
  productId: string;
  barcode: string;
  productType: ProductType;
  confirmedIngredientText: string;
  normalizedIngredients: NormalizedIngredient[];
  ocrConfidence: number;
  /**
   * Which analysis path produced this record. Missing on records saved
   * before this field existed — those are always treated as "ingredients"
   * (see readContentCategory in Product.tsx), the only path that existed
   * then.
   */
  contentCategory?: ContentCategory;
  /**
   * Populated only when contentCategory is "ingredients" (the default when
   * the field is missing, for records saved before content categories
   * existed). See nutritionAnalysis/chemicalAnalysis below for the other
   * two paths' structured results.
   */
  structured?: StructuredAnalysis;
  score: ScoreBreakdown;
  /**
   * Optional because history items analyzed before this field existed
   * don't have it. Product.tsx falls back to deriving these on the client
   * (src/utils/ingredientInsights.ts) when they are missing.
   */
  ingredientInsights?: IngredientInsight[];
  executiveSummary?: ExecutiveSummary;
  /**
   * Declared EU allergens for this scan, on every path that can have them.
   * Missing on records saved before the notice existed and null when the
   * product declares none — Product.tsx derives it locally in the first
   * case (src/utils/ingredientInsights.ts).
   */
  allergenNotice?: AllergenNotice | null;
  /**
   * Populated only when contentCategory is "nutrition"/"chemical_composition"
   * respectively — siblings of the ingredients-shaped fields above rather
   * than a replacement, so old records and the ingredients path never need
   * to change shape.
   */
  nutritionAnalysis?: {
    structured: StructuredNutritionAnalysis;
    score: ScoreBreakdown;
    insights: NutritionInsight[];
    executiveSummary: ExecutiveSummary;
  };
  chemicalAnalysis?: {
    structured: StructuredChemicalAnalysis;
    score: ScoreBreakdown;
    insights: ChemicalInsight[];
    executiveSummary: ExecutiveSummary;
  };
  unknownCategoryMessage?: string;
  analyzedAt: string;
  analysisVersion: string;
}

export interface Product {
  id: string;
  barcode: string;
  name: string;
  brand: string;
  ingredients: string[];
  description: string;
  isDemo: boolean;
}

export interface ScanHistoryItem {
  reviewed?: boolean;
  privateScan?: boolean;
  temporary?: boolean;
  lastChecked?: string;
  id: string;
  barcode: string;
  status: ScanStatus;
  scannedAt: string;
  productId?: string;
  productName?: string;
  /** The brand as identified, kept apart so the page can show it under the name. */
  productBrand?: string;
  ingredientsPhoto?: string;
  productPhoto?: string;
  ocrRawText?: string;
  ocrConfidence?: number;
  ocrLabelType?: OcrLabelType;
  userCorrectedText?: string;
  /**
   * The user's manual correction of the detected content category from the
   * review screen, if they used the override dropdown. Undefined means
   * "let the Worker decide" (heuristic, then AI fallback).
   */
  categoryOverride?: ContentCategory;
  normalizedIngredients?: NormalizedIngredient[];
  analysis?: ProductAnalysisRecord;
  /**
   * The text on this item is an extra photo of a product that already has
   * an analysis (the "add the missing photo" button), to be merged with the
   * stored analysis rather than scored on its own.
   */
  mergeWithStored?: boolean;
  /**
   * OCR text of other label photos taken in the same scan — the nutrition
   * table photographed apart from the ingredient list — scored together with
   * the main text as one product.
   */
  extraLabelTexts?: string[];
  /**
   * Set while the analysis runs in the background (see analysisJobs.ts), so
   * the History list and the Product page can say so and a reload can pick
   * the work back up. Cleared on success.
   */
  analysisState?: "running" | "failed";
  /**
   * Set when the whole result was built from Open Food Facts' record, with no
   * photograph. Absent for a scanned label. The product page says so and
   * offers to scan the label instead.
   */
  dataSource?: "off";
}
