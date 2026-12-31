import type { NutritionEvidence } from "./nutritionFacts";

/**
 * A plain water has no nutrition table to photograph: its label is a list of
 * dissolved minerals (a "chemical analysis"), and every real table would read
 * zero. Scored as an unfinished food it was capped at 65 — "moderate" — and
 * told to add a table that does not exist (Βίκος, 5201946010022).
 *
 * The Nutri-Score already grades plain water A; this recognises the label so
 * that grade can be used when Open Food Facts has no record to say so.
 */

function fold(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{M}+/gu, "")
    .toLowerCase();
}

/** What a list of water and its minerals is made of, and nothing else. */
const WATER_WORDS = new Set([
  "water", "aqua", "νερο", "μεταλλικο", "φυσικο", "mineral", "natural", "spring",
  "calcium", "magnesium", "sodium", "potassium", "bicarbonate", "bicarbonates",
  "chloride", "sulfate", "sulphate", "nitrate", "silica", "fluoride",
  "ασβεστιο", "μαγνησιο", "νατριο", "καλιο", "υδρογονανθρακικα", "χλωριον",
  "θειικα", "νιτρικα", "πυριτιο", "φθοριο",
  "ca", "mg", "na", "k", "cl", "f", "so4", "no3", "hco3", "sio2", "co2",
  "πηγης", "επιτραπεζιο", "εμφιαλωμενο",
  "carbonated", "sparkling", "αεριουχο", "διοξειδιο", "ανθρακα", "του", "of", "and", "και",
]);

/** The minerals a water label lists, by symbol or name. */
const MINERALS = [
  "ca|calcium|ασβεστιο",
  // Not the "mg" of "mg/l".
  "mg(?!\\s?/)|magnesium|μαγνησιο",
  "na|sodium|νατριο",
  "k|potassium|καλιο",
  "hco|hco3|bicarbonates?|(?:οξινα|υδρογονο) ?ανθρακικα",
  "so4|sul(?:ph|f)ates?|θειικα",
  "cl|chlorides?|χλωριον?|χλωριουχα",
  "no3|nitrates?|νιτρικα",
].map((names) => new RegExp(`(?<!\\p{L})(?:${names})(?!\\p{L})`, "u"));

const ANALYSIS_NAMES =
  /(chemical analysis|water analysis|typical analysis|mineral analysis|χημικη (αναλυση|συσταση)|μεταλλικο νερο|mineral water|spring water|νερο πηγης|επιτραπεζιο νερο)/;

function isWaterAnalysisText(folded: string): boolean {
  // Always per litre: this is what keeps a pet food's "chemical composition"
  // or a fortified food's minerals out.
  if (!/mg\s?\/\s?l/.test(folded)) {
    return false;
  }

  if (/(chemical analysis|χημικη αναλυση)/.test(folded) && /\b(ca|mg|na)\b/.test(folded)) {
    return true;
  }

  // Real tables print the unit once in a heading, write ions as "Ca++", or
  // name them in Greek; three distinct minerals are what identify them.
  return (
    ANALYSIS_NAMES.test(folded) &&
    MINERALS.filter((mineral) => mineral.test(folded)).length >= 3
  );
}

/** A photographed mineral analysis of a water. */
export function isWaterAnalysis(text: string): boolean {
  return isWaterAnalysisText(fold(text));
}

function isMineralList(folded: string): boolean {
  const words = folded.split(/[^\p{L}\p{N}]+/u).filter((word) => word.length > 0);

  return (
    words.length > 0 &&
    words.some((word) => word === "aqua" || word === "water" || word === "νερο") &&
    words.every((word) => WATER_WORDS.has(word))
  );
}

/** What the label calls this water, as the one item of its ingredient list. */
export function waterName(texts: string[]): string {
  const folded = fold(texts.join(" "));

  if (/μεταλλικ|mineral/.test(folded)) return "Φυσικό μεταλλικό νερό";
  if (/πηγης|spring/.test(folded)) return "Φυσικό νερό πηγής";
  return "Εμφιαλωμένο νερό";
}

export function isPlainWaterLabel(text: string | null | undefined): boolean {
  if (!text) {
    return false;
  }

  const folded = fold(text);

  return isWaterAnalysisText(folded) || isMineralList(folded);
}

/** The evidence a plain water stands on: the category alone, no quantities. */
export const PLAIN_WATER_EVIDENCE: NutritionEvidence = {
  source: "label",
  categoryTags: ["en:waters"],
  facts: {
    energyKj: null,
    fat: null,
    saturates: null,
    carbohydrate: null,
    sugars: null,
    fibre: null,
    protein: null,
    salt: null,
    fruitVegLegumesPct: null,
    isBeverage: true,
    abv: null,
  },
};
