export const reportReasons = {
  allergen: "Αλλεργιογόνα ή ίχνη",
  label: "Συστατικά ή διατροφικά στοιχεία",
  category: "Λάθος προϊόν ή κατηγορία",
  score: "Βαθμολογία",
  photo: "Φωτογραφία",
};

export type ReportReason = keyof typeof reportReasons;
export interface ProductReport {
  id: number;
  barcode: string;
  reason: ReportReason;
  score: number | null;
  created_at: string;
  version: string | null;
}

export function parseReport(input: unknown) {
  if (!input || typeof input !== "object") return null;
  const { barcode, reason, score } = input as Partial<ProductReport>;
  if (typeof barcode !== "string" || !/^\d{8,14}$/.test(barcode) ||
      typeof reason !== "string" || !Object.hasOwn(reportReasons, reason) ||
      !(score === null || (typeof score === "number" && Number.isInteger(score) && score >= 0 && score <= 100))) return null;
  const version = (input as Partial<ProductReport>).version;
  return { barcode, reason, score,
    version: typeof version === "string" && /^\d{4}(?:[.-]\d{1,4}){1,3}$/.test(version) ? version : null };

}
