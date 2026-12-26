/**
 * The nutrition rows of a result, written from the measured values.
 *
 * A language model used to write these: it cost a call per scan, sometimes
 * returned nothing usable, and its wording could make health claims the label
 * does not support. Each row now says how a figure compares with a published
 * band, so the same table always gives the same text.
 */
import type { NutritionFinding, WorkerNutritionResult } from "./nutritionAnalysis";
import type { NutritionEvidence, NutritionFacts } from "./nutritionFacts";

const FOP_SOURCE = "UK FSA front of pack nutrition labelling";
const FOP_URL =
  "https://www.food.gov.uk/business-guidance/nutrition-labelling";
const CLAIMS_SOURCE = "Κανονισμός (ΕΚ) 1924/2006";
const CLAIMS_URL = "https://eur-lex.europa.eu/eli/reg/2006/1924/oj";

/** [low up to, high above] in grams, per 100 g and per 100 ml. */
const BANDS = {
  fat: { name: "Λιπαρά", key: "fat", solid: [3, 17.5], drink: [1.5, 8.75] },
  saturates: { name: "Κορεσμένα λιπαρά", key: "saturated_fat", solid: [1.5, 5], drink: [0.75, 2.5] },
  sugars: { name: "Σάκχαρα", key: "sugar", solid: [5, 22.5], drink: [2.5, 11.25] },
  salt: { name: "Αλάτι", key: "salt", solid: [0.3, 1.5], drink: [0.3, 0.75] },
} as const;

function greek(value: number): string {
  return String(Math.round(value * 100) / 100).replace(".", ",");
}

function row(
  name: string,
  key: string,
  amount: string,
  severity: NutritionFinding["severity"],
  title: string,
  explanation: string,
  source: { name: string; url: string } | null = null,
): NutritionFinding {
  return {
    nutrient: name,
    normalizedName: key,
    amount,
    severity,
    title,
    explanation,
    evidenceType: source ? "regulatory" : "label",
    sourceName: source?.name ?? null,
    sourceUrl: source?.url ?? null,
    confidence: 0.9,
  };
}

function findingsFor(facts: NutritionFacts): NutritionFinding[] {
  const per = facts.isBeverage ? "100 ml" : "100 g";
  const findings: NutritionFinding[] = [];

  if (facts.energyKj !== null) {
    findings.push(row("Ενέργεια", "energy",
      `${Math.round(facts.energyKj / 4.184)} kcal ανά ${per}`, "info",
      "Ενέργεια", `${Math.round(facts.energyKj)} kJ ανά ${per}, όπως δηλώνεται.`));
  }

  for (const field of ["fat", "saturates", "sugars", "salt"] as const) {
    const value = facts[field];
    if (value === null) continue;

    const { name, key, solid, drink } = BANDS[field];
    const [low, high] = facts.isBeverage ? drink : solid;
    const [severity, level, reason] =
      value > high
        ? (["attention", "υψηλή τιμή", `Πάνω από ${greek(high)} g ανά ${per} θεωρείται υψηλή τιμή.`] as const)
        : value <= low
          ? (["positive", "χαμηλή τιμή", `Έως ${greek(low)} g ανά ${per} θεωρείται χαμηλή τιμή.`] as const)
          : (["info", "μέτρια τιμή", `Ανάμεσα σε ${greek(low)} και ${greek(high)} g ανά ${per}.`] as const);

    findings.push(row(name, key, `${greek(value)} g ανά ${per}`, severity,
      `${name}: ${level}`, reason, { name: FOP_SOURCE, url: FOP_URL }));
  }

  if (facts.fibre !== null && facts.fibre > 0) {
    const rich = facts.fibre >= 3;
    findings.push(row("Φυτικές ίνες", "fiber", `${greek(facts.fibre)} g ανά ${per}`,
      rich ? "positive" : "info",
      rich ? "Πηγή φυτικών ινών" : "Φυτικές ίνες",
      rich ? "Τουλάχιστον 3 g ανά 100 g." : "Κάτω από 3 g ανά 100 g.",
      { name: CLAIMS_SOURCE, url: CLAIMS_URL }));
  }

  if (facts.protein !== null) {
    findings.push(row("Πρωτεΐνες", "protein", `${greek(facts.protein)} g ανά ${per}`,
      "info", "Πρωτεΐνες", "Η τιμή που δηλώνεται στον πίνακα."));
  }

  return findings;
}

const PET_FOOD = /(?:τροφη για (?:σκυλ|γατ)|ζωοτροφ|\b(?:pet food|dog food|cat food)\b)/u;

export function buildDeterministicNutrition(
  evidence: NutritionEvidence | null,
  labelText: string,
  confidence: number,
): WorkerNutritionResult {
  const findings = evidence ? findingsFor(evidence.facts) : [];
  const flagged = findings.filter((finding) => finding.severity === "attention");
  const folded = labelText.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

  return {
    subtype: PET_FOOD.test(folded) ? "pet_food" : findings.length > 0 ? "human_food" : "unknown",
    summary: findings.length === 0
      ? "Ο διατροφικός πίνακας δεν διαβάστηκε καθαρά."
      : flagged.length === 0
        ? "Καμία από τις τιμές του πίνακα δεν είναι υψηλή."
        : `Υψηλές τιμές στον πίνακα: ${flagged.map((finding) => finding.nutrient.toLowerCase()).join(", ")}.`,
    positives: findings
      .filter((finding) => finding.severity === "positive")
      .map((finding) => finding.title)
      .slice(0, 4),
    attentionItems: flagged.map((finding) => `${finding.nutrient}: ${finding.amount}`),
    nutritionFindings: findings,
    insufficientDataReasons: [],
    confidence: Math.max(0, Math.min(1, confidence)),
  };
}
