import type { ScanHistoryItem } from "../types";
import { checkCachedProduct } from "./analysisClient";
import { buildAnalysisRecord, insufficientScore } from "./analysisRecord";
import { getHistoryItem, updateHistoryItem } from "./historyService";

// Refresh the entire display snapshot. A corrected allergen, source, deleted
// photo or revoked result need not change either the number or the rules.
export async function refreshFromCatalogue(item: ScanHistoryItem, isCurrent = () => true): Promise<ScanHistoryItem | null> {
  if (!item.barcode || !item.analysis || item.analysisState || item.privateScan || item.temporary) return null;
  const cached = await checkCachedProduct(item.barcode, true);
  if (!isCurrent()) return null;
  const current = getHistoryItem(item.id);
  if (!current?.analysis || current.analysisState || current.privateScan ||
      current.analysis.analyzedAt !== item.analysis.analyzedAt) return null;
  let patch: Partial<ScanHistoryItem>;
  if (!cached) {
    // Unpublished OCR and OFF results exist only on this device.
    if (item.status !== "known" || item.dataSource === "off") return null;
    patch = {
      reviewed: false, productPhoto: undefined, productName: undefined, productBrand: undefined,
      userCorrectedText: undefined, ocrRawText: undefined, normalizedIngredients: [],
      analysis: {
        productId: item.id, barcode: item.barcode, productType: "unknown", contentCategory: "unknown",
        confirmedIngredientText: "", normalizedIngredients: [], ocrConfidence: 0,
        analysisVersion: item.analysis.analysisVersion, analyzedAt: new Date().toISOString(),
        score: insufficientScore("Το αποτέλεσμα αποσύρθηκε.", 0),
        unknownCategoryMessage: "Το αποτέλεσμα αποσύρθηκε από τον κατάλογο. Μπορείς να ελέγξεις ξανά την ετικέτα.",
      },
    };
  } else {
    if (cached.result.contentCategory === "unknown") return null;
    patch = {
      analysis: buildAnalysisRecord(cached.result, item.productId ?? item.id, item,
        cached.sourceText, [], cached.result.score.confidence),
      reviewed: cached.reviewed,
      productName: cached.productName ?? undefined, productBrand: cached.brand ?? undefined,
      productPhoto: cached.photoUrl ?? undefined, dataSource: cached.dataSource ?? undefined,
      ocrRawText: cached.sourceText, userCorrectedText: cached.sourceText, normalizedIngredients: [],
    };
  }
  if (!updateHistoryItem(item.id, { ...patch, lastChecked: new Date().toISOString() })) {
    throw new Error("storage");
  }
  return getHistoryItem(item.id) ?? null;
}
