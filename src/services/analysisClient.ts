import { analysisVersion, apiBaseUrl, apiConfigurationError } from "../config";
import { UserFacingError, logServerFailure, networkFailureMessage } from "./errors";
import type {
  AllergenNotice,
  ChemicalInsight,
  ContentCategory,
  ExecutiveSummary,
  IngredientInsight,
  NutritionInsight,
  OcrLabelType,
  ProductAnalysisRecord,
  ScoreBreakdown,
  StructuredAnalysis,
  StructuredChemicalAnalysis,
  StructuredNutritionAnalysis,
} from "../types";

type AnalysisRequest = Omit<
  ProductAnalysisRecord,
  | "structured"
  | "score"
  | "analyzedAt"
  | "analysisVersion"
  | "contentCategory"
  | "ingredientInsights"
  | "executiveSummary"
  | "nutritionAnalysis"
  | "chemicalAnalysis"
  | "unknownCategoryMessage"
> & {
  /**
   * Verdict of the OCR step. The worker uses it to avoid rejecting a scan
   * that OCR already confirmed as an ingredient list. Optional, so older
   * callers keep working unchanged.
   */
  ocrLabelType?: OcrLabelType;

  /**
   * Length of the raw OCR text, used only for server-side diagnostics.
   */
  ocrTextLength?: number;

  /**
   * The user's manual correction of the detected content category, if they
   * used the override dropdown on the review screen. Undefined lets the
   * Worker decide (heuristic, then AI fallback).
   */
  categoryOverride?: ContentCategory;

  /**
   * Product title/brand already known from an earlier step (barcode
   * lookup or vision identify), if any. The Worker uses it only to filter
   * that same text back out of the extracted ingredients/nutrition/
   * chemical block when OCR captures it there too.
   */
  productTitle?: string;

  /** Merge this photo's text with the product's stored analysis. */
  mergeWithStored?: boolean;

  /** OCR text of the scan's other label photos (e.g. the nutrition table). */
  additionalLabelTexts?: string[];
};

const defaultScore: ScoreBreakdown = {
  score: null,
  band: "insufficient_data",
  deductions: [],
  bonuses: [],
  confidence: 0,
  lowConfidenceReason: null,
  insufficientDataReasons: [
    "Η απάντηση του διακομιστή δεν περιείχε βαθμολογία.",
  ],
  scoringVersion: analysisVersion,
};

const defaultExecutiveSummary: ExecutiveSummary = {
  overallVerdict: "",
  safeIngredients: 0,
  cautionIngredients: 0,
  highImpactIngredients: 0,
  highlights: [],
  watchOutFor: [],
};

export type AnalysisApiResult =
  | {
      contentCategory: "ingredients";
      structured: StructuredAnalysis;
      score: ScoreBreakdown;
      ingredientInsights: IngredientInsight[];
      executiveSummary: ExecutiveSummary;
      allergenNotice: AllergenNotice | null;
    }
  | {
      contentCategory: "nutrition";
      structured: StructuredNutritionAnalysis;
      score: ScoreBreakdown;
      nutritionInsights: NutritionInsight[];
      executiveSummary: ExecutiveSummary;
      allergenNotice: AllergenNotice | null;
    }
  | {
      contentCategory: "chemical_composition";
      structured: StructuredChemicalAnalysis;
      score: ScoreBreakdown;
      chemicalInsights: ChemicalInsight[];
      executiveSummary: ExecutiveSummary;
    }
  | {
      contentCategory: "unknown";
      message: string;
      insufficientDataReasons: string[];
    };

// Raw shape of whatever the Worker sent back — deliberately loose since it
// varies by contentCategory and older/rolling deployments may omit fields.
interface RawAnalysisResponse {
  contentCategory?: ContentCategory;
  message?: string;
  score?: ScoreBreakdown;
  executiveSummary?: ExecutiveSummary;
  ingredientInsights?: IngredientInsight[];
  nutritionInsights?: NutritionInsight[];
  chemicalInsights?: ChemicalInsight[];
  allergenNotice?: AllergenNotice | null;
  insufficientDataReasons?: string[];
  [key: string]: unknown;
}

export async function runAnalysis(
  request: AnalysisRequest,
): Promise<AnalysisApiResult> {
  if (apiConfigurationError) {
    throw new UserFacingError(apiConfigurationError);
  }

  // "mixed" means a label that carries both an ingredient list and a
  // nutrition table, which is exactly the case we want treated as an
  // ingredient list.
  const ocrLabelType =
    request.ocrLabelType === "mixed"
      ? "ingredients"
      : request.ocrLabelType;

  const payload = {
    ...request,
    ...(ocrLabelType ? { ocrLabelType } : {}),
  };

  const response = await requestJson<RawAnalysisResponse>(
    "/api/analysis/run",
    payload,
  );

  return parseAnalysisApiResult(response);
}

export interface CachedProductLookup {
  reviewed: boolean;
  result: AnalysisApiResult;
  /** From the products row, not the analysis envelope. */
  productName: string | null;
  /** The brand on its own, when the catalogue has read it. */
  brand: string | null;
  /** Public URL of a photo someone already took for this barcode. */
  photoUrl: string | null;
  /** The label text the stored score was computed from, if recorded. */
  sourceText: string;
  /** "off" when the stored result was built from Open Food Facts, not a photo. */
  dataSource: "off" | null;
}

// Only a successful explicit miss may start the photo flow.
export async function checkCachedProduct(
  barcode: string, refresh = false,
): Promise<CachedProductLookup | null> {
  const failed = new UserFacingError("Δεν μπορέσαμε να ελέγξουμε τον κατάλογο. Δοκίμασε ξανά.");
  if (apiConfigurationError || !barcode.trim()) throw failed;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15_000);
  let body: unknown;
  try {
    const url = new URL("/api/product/cache/" + encodeURIComponent(barcode), apiBaseUrl);
    if (refresh) url.searchParams.set("refresh", "1");
    const response = await fetch(url, { signal: controller.signal, cache: "no-store" });
    if (!response.ok) throw failed;
    body = await response.json();
  } catch (error) {
    if (error instanceof UserFacingError) throw error;
    throw new UserFacingError(networkFailureMessage(error, "catalogue"));
  } finally {
    clearTimeout(timeout);
  }
  if (!isPlainObject(body)) throw failed;
  if (body.found === false) return null;
  if (body.found !== true || !isPlainObject(body.result)) throw failed;
  const raw = body.result;
  const parsed = parseAnalysisApiResult(raw);
  if (!isWellFormedAnalysisResult(parsed)) throw failed;
  const meta = body;
  const envelope = raw;
  return {
    reviewed: body.reviewed === true,
    result: parsed,
    productName:
      typeof meta.productName === "string" ? meta.productName : null,
    brand:
      typeof meta.brand === "string" && meta.brand.trim()
        ? meta.brand.trim()
        : null,
    photoUrl: typeof meta.photoUrl === "string" ? meta.photoUrl : null,
    sourceText:
      typeof envelope.sourceText === "string" ? envelope.sourceText : "",
    dataSource: envelope.dataSource === "off" ? "off" : null,
  };
}

const VALID_SCORE_BANDS = new Set([
  "excellent",
  "good",
  "moderate",
  "attention",
  "high_attention",
  "insufficient_data",
]);

function isValidScore(value: unknown): value is ScoreBreakdown {
  if (!value || typeof value !== "object") {
    return false;
  }

  const score = value as Partial<ScoreBreakdown>;

  return (
    VALID_SCORE_BANDS.has(score.band as string) &&
    (score.band === "insufficient_data" ? score.score === null :
      typeof score.score === "number" && score.score >= 0 && score.score <= 100) &&
    typeof score.confidence === "number" &&
    Number.isFinite(score.confidence) &&
    Array.isArray(score.deductions) &&
    Array.isArray(score.bonuses)
  );
}

function isPlainObject(
  value: unknown,
): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

/**
 * Structural check for exactly the fields buildAnalysisRecord and the
 * Product page read without a guard (score.band drives an object lookup
 * in Product.tsx that throws on an unrecognised key; the insight arrays
 * are iterated directly). Not a full schema validation — just enough to
 * guarantee those specific reads are safe.
 */
/**
 * Parses a Worker analysis envelope the way the catalogue path does and keeps
 * it only if it is well formed. Used for results the Worker built itself
 * (Open Food Facts); anything off-shape is "no result", never an error.
 */
export function parseTrustedAnalysis(
  raw: unknown,
): { result: AnalysisApiResult; sourceText: string } | null {
  if (!raw || typeof raw !== "object") {
    return null;
  }

  const parsed = parseAnalysisApiResult(raw as RawAnalysisResponse);

  if (!isWellFormedAnalysisResult(parsed)) {
    return null;
  }

  const sourceText = (raw as Record<string, unknown>).sourceText;

  return {
    result: parsed,
    sourceText: typeof sourceText === "string" ? sourceText : "",
  };
}

export function isWellFormedAnalysisResult(
  result: AnalysisApiResult,
): boolean {
  if (result.contentCategory === "unknown") {
    return false;
  }

  if (!isValidScore(result.score)) {
    return false;
  }

  if (!isPlainObject(result.executiveSummary)) {
    return false;
  }

  if (!isPlainObject(result.structured)) {
    return false;
  }

  if (result.contentCategory === "ingredients") {
    return (
      Array.isArray(result.ingredientInsights) &&
      (result.allergenNotice === null ||
        isPlainObject(result.allergenNotice))
    );
  }

  if (result.contentCategory === "nutrition") {
    return (
      Array.isArray(result.nutritionInsights) &&
      (result.allergenNotice === null ||
        isPlainObject(result.allergenNotice))
    );
  }

  // chemical_composition
  return Array.isArray(result.chemicalInsights);
}

function parseAnalysisApiResult(
  response: RawAnalysisResponse,
): AnalysisApiResult {
  // Older/mismatched Worker deployments during a rolling release won't send
  // contentCategory yet — default to "ingredients", the only path that
  // existed before this field.
  const category = response.contentCategory ?? "ingredients";

  if (category === "unknown") {
    return {
      contentCategory: "unknown",
      message:
        response.message ??
        "Δεν αναγνωρίστηκε ο τύπος περιεχομένου.",
      insufficientDataReasons: response.insufficientDataReasons ?? [],
    };
  }

  if (category === "nutrition") {
    return {
      contentCategory: "nutrition",
      structured: {
        subtype: (response.subtype as StructuredNutritionAnalysis["subtype"]) ?? "unknown",
        summary: (response.summary as string) ?? "",
        positives: (response.positives as string[]) ?? [],
        attentionItems: (response.attentionItems as string[]) ?? [],
        nutritionFindings:
          (response.nutritionFindings as StructuredNutritionAnalysis["nutritionFindings"]) ??
          [],
        insufficientDataReasons: response.insufficientDataReasons ?? [],
        confidence: (response.confidence as number) ?? 0,
      },
      score: response.score ?? defaultScore,
      nutritionInsights: response.nutritionInsights ?? [],
      executiveSummary: response.executiveSummary ?? defaultExecutiveSummary,
      // Older Worker deployments don't send this during a rolling release;
      // Product.tsx then derives the notice from the findings instead.
      allergenNotice: response.allergenNotice ?? null,
    };
  }

  if (category === "chemical_composition") {
    return {
      contentCategory: "chemical_composition",
      structured: {
        sourceType: (response.sourceType as StructuredChemicalAnalysis["sourceType"]) ?? "unknown",
        summary: (response.summary as string) ?? "",
        positives: (response.positives as string[]) ?? [],
        attentionItems: (response.attentionItems as string[]) ?? [],
        chemicalFindings:
          (response.chemicalFindings as StructuredChemicalAnalysis["chemicalFindings"]) ??
          [],
        insufficientDataReasons: response.insufficientDataReasons ?? [],
        confidence: (response.confidence as number) ?? 0,
      },
      score: response.score ?? defaultScore,
      chemicalInsights: response.chemicalInsights ?? [],
      executiveSummary: response.executiveSummary ?? defaultExecutiveSummary,
    };
  }

  return {
    contentCategory: "ingredients",
    structured: {
      productType: (response.productType as StructuredAnalysis["productType"]) ?? "unknown",
      summary: (response.summary as string) ?? "",
      positives: (response.positives as string[]) ?? [],
      attentionItems: (response.attentionItems as string[]) ?? [],
      potentialAllergens: (response.potentialAllergens as string[]) ?? [],
      ingredientFindings:
        (response.ingredientFindings as StructuredAnalysis["ingredientFindings"]) ??
        [],
      insufficientDataReasons: response.insufficientDataReasons ?? [],
      confidence: (response.confidence as number) ?? 0,
    },
    // Older/mismatched Worker deployments during a rolling release, or a
    // malformed response, might not carry a score at all — default rather
    // than letting the UI crash trying to read fields off undefined.
    score: response.score ?? defaultScore,
    // Older Worker deployments won't send these yet during a rolling
    // release, so default to empty rather than letting the UI crash.
    ingredientInsights: response.ingredientInsights ?? [],
    executiveSummary: response.executiveSummary ?? defaultExecutiveSummary,
    allergenNotice: response.allergenNotice ?? null,
  };
}

async function requestJson<T>(
  path: string,
  body: unknown,
): Promise<T> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 90_000);

  let response: Response;

  try {
    response = await fetch(`${apiBaseUrl}${path}`, {
      method: "POST",
      headers: {
        "content-type": "application/json; charset=utf-8",
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
  } catch (error) {
    throw new UserFacingError(networkFailureMessage(error, path));
  } finally {
    clearTimeout(timeout);
  }

  const result: unknown = await response.json().catch(() => null);

  if (!response.ok) {
    logServerFailure(path, response.status);
    throw new UserFacingError(
      typeof result === "object" &&
        result !== null &&
        "error" in result &&
        typeof result.error === "string"
        ? result.error
        : "Η ανάλυση δεν ολοκληρώθηκε. Δοκίμασε ξανά.",
    );
  }

  return result as T;
}
