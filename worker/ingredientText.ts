export interface IngredientTextResult {
  rawText: string;
  ingredientText: string | null;
  labelType: "ingredients" | "nutrition" | "mixed" | "unknown";
  confidence: number;
  isValid: boolean;
  reasons: string[];
}

const INGREDIENT_HEADINGS = [
  "\u03c3\u03c5\u03c3\u03c4\u03b1\u03c4\u03b9\u03ba\u03b1",
  "\u03c3\u03c5\u03c3\u03c4\u03b1\u03c4\u03b9\u03ba\u03ac",
  "ingredients",
  "ingredient list",
  "ingredienti",
  "ingredients list",
  "ingr\u00e9dients",
  "ingredientes",
  "ingredi\u00ebnten",
  "zutaten",
  "zutatenliste",
  "inci",
  "composition",
  "\u03c3\u03cd\u03bd\u03b8\u03b5\u03c3\u03b7",
  "\u03c3\u03c5\u03bd\u03b8\u03b5\u03c3\u03b7",
  "\u03c0\u03b5\u03c1\u03b9\u03ad\u03c7\u03b5\u03b9",
  "\u03c0\u03b5\u03c1\u03b9\u03b5\u03c7\u03b5\u03b9",
  "contains",
];

const SECTION_BOUNDARIES = [
  "nutrition",
  "nutrition facts",
  "nutrition declaration",
  "nutritional information",
  "dietary information",
  "\u03b4\u03b9\u03b1\u03c4\u03c1\u03bf\u03c6\u03b9\u03ba\u03ad\u03c2 \u03c0\u03bb\u03b7\u03c1\u03bf\u03c6\u03bf\u03c1\u03af\u03b5\u03c2",
  "\u03b4\u03b9\u03b1\u03c4\u03c1\u03bf\u03c6\u03b9\u03ba\u03b5\u03c2 \u03c0\u03bb\u03b7\u03c1\u03bf\u03c6\u03bf\u03c1\u03b9\u03b5\u03c2",
  "\u03b4\u03b9\u03b1\u03c4\u03c1\u03bf\u03c6\u03b9\u03ba\u03ae \u03b4\u03ae\u03bb\u03c9\u03c3\u03b7",
  "\u03b4\u03b9\u03b1\u03c4\u03c1\u03bf\u03c6\u03b9\u03ba\u03b7 \u03b4\u03b7\u03bb\u03c9\u03c3\u03b7",
  "\u03b4\u03b9\u03b1\u03c4\u03c1\u03bf\u03c6\u03b9\u03ba\u03ac \u03c3\u03c4\u03bf\u03b9\u03c7\u03b5\u03af\u03b1",
  "\u03b4\u03b9\u03b1\u03c4\u03c1\u03bf\u03c6\u03b9\u03ba\u03b1 \u03c3\u03c4\u03bf\u03b9\u03c7\u03b5\u03b9\u03b1",
  "\u03bf\u03b4\u03b7\u03b3\u03af\u03b5\u03c2 \u03c7\u03c1\u03ae\u03c3\u03b7\u03c2",
  "\u03bf\u03b4\u03b7\u03b3\u03b9\u03b5\u03c2 \u03c7\u03c1\u03b7\u03c3\u03b7\u03c2",
  "directions",
  "preparation",
  "warnings",
  "\u03c0\u03c1\u03bf\u03b5\u03b9\u03b4\u03bf\u03c0\u03bf\u03af\u03b7\u03c3\u03b7",
  "\u03c0\u03c1\u03bf\u03b5\u03b9\u03b4\u03bf\u03c0\u03bf\u03b9\u03b7\u03c3\u03b7",
  "\u03c0\u03c1\u03bf\u03b5\u03b9\u03b4\u03bf\u03c0\u03bf\u03b9\u03ae\u03c3\u03b5\u03b9\u03c2",
  "\u03c0\u03c1\u03bf\u03b5\u03b9\u03b4\u03bf\u03c0\u03bf\u03b9\u03b7\u03c3\u03b5\u03b9\u03c2",
  "storage",
  "\u03b1\u03c0\u03bf\u03b8\u03ae\u03ba\u03b5\u03c5\u03c3\u03b7",
  "\u03b1\u03c0\u03bf\u03b8\u03b7\u03ba\u03b5\u03c5\u03c3\u03b7",
  "keep in",
  "best before",
  "\u03b1\u03bd\u03ac\u03bb\u03c9\u03c3\u03b7 \u03ba\u03b1\u03c4\u03ac \u03c0\u03c1\u03bf\u03c4\u03af\u03bc\u03b7\u03c3\u03b7",
  "\u03b1\u03bd\u03b1\u03bb\u03c9\u03c3\u03b7 \u03ba\u03b1\u03c4\u03b1 \u03c0\u03c1\u03bf\u03c4\u03b9\u03bc\u03b7\u03c3\u03b7",
  "manufacturer",
  "distributor",
  "distributed by",
  "\u03c0\u03b1\u03c1\u03b1\u03c3\u03ba\u03b5\u03c5\u03ac\u03b6\u03b5\u03c4\u03b1\u03b9",
  "\u03c0\u03b1\u03c1\u03b1\u03c3\u03ba\u03b5\u03c5\u03b1\u03b6\u03b5\u03c4\u03b1\u03b9",
  "\u03b4\u03b9\u03b1\u03bd\u03ad\u03bc\u03b5\u03c4\u03b1\u03b9",
  "\u03b4\u03b9\u03b1\u03bd\u03b5\u03bc\u03b5\u03c4\u03b1\u03b9",
  "contact",
  "website",
  "email",
  "barcode",
  "recycling",
  "recycling information",
  "imported by",
  "\u03b5\u03b9\u03c3\u03ac\u03b3\u03b5\u03c4\u03b1\u03b9",
  "\u03b5\u03b9\u03c3\u03b1\u03b3\u03b5\u03c4\u03b1\u03b9",
];

const NOISE_MARKERS = [
  "http://",
  "https://",
  "www.",
  ".com",
  ".gr",
  ".eu",
  "@",
  "tel:",
  "telephone",
  "phone",
  "fax:",
  "made in",
  "\u03c0\u03b1\u03c1\u03b1\u03c3\u03ba\u03b5\u03c5\u03ac\u03b6\u03b5\u03c4\u03b1\u03b9",
  "\u03c0\u03b1\u03c1\u03b1\u03c3\u03ba\u03b5\u03c5\u03b1\u03b6\u03b5\u03c4\u03b1\u03b9",
  "distributed by",
  "\u03b4\u03b9\u03b1\u03bd\u03ad\u03bc\u03b5\u03c4\u03b1\u03b9",
  "\u03b4\u03b9\u03b1\u03bd\u03b5\u03bc\u03b5\u03c4\u03b1\u03b9",
  "imported by",
  "\u03b5\u03b9\u03c3\u03ac\u03b3\u03b5\u03c4\u03b1\u03b9",
  "\u03b5\u03b9\u03c3\u03b1\u03b3\u03b5\u03c4\u03b1\u03b9",
  "\u03b4\u03c1\u03bf\u03c3\u03b5\u03c1\u03cc",
  "\u03b4\u03c1\u03bf\u03c3\u03b5\u03c1\u03bf",
  "cool place",
  "keep in",
  "store in",
  "\u03b1\u03c0\u03bf\u03b8\u03b7\u03ba\u03b5\u03cd\u03c3\u03c4\u03b5",
  "\u03b1\u03c0\u03bf\u03b8\u03b7\u03ba\u03b5\u03c5\u03c3\u03c4\u03b5",
  "suitable for",
  "low sodium",
  "low content",
  "minerals",
  "diet",
  "lot:",
  "batch",
  "best before",
  "\u03b1\u03bd\u03ac\u03bb\u03c9\u03c3\u03b7 \u03ba\u03b1\u03c4\u03ac \u03c0\u03c1\u03bf\u03c4\u03af\u03bc\u03b7\u03c3\u03b7",
  "\u03b1\u03bd\u03b1\u03bb\u03c9\u03c3\u03b7 \u03ba\u03b1\u03c4\u03b1 \u03c0\u03c1\u03bf\u03c4\u03b9\u03bc\u03b7\u03c3\u03b7",
  "neck of bottle",
  "s.a.",
  "a.b.e.e",
  "ltd",
  "gmbh",
  "s.p.a.",
];

const NUTRITION_MARKERS = [
  "energy",
  "\u03b5\u03bd\u03ad\u03c1\u03b3\u03b5\u03b9\u03b1",
  "\u03b5\u03bd\u03b5\u03c1\u03b3\u03b5\u03b9\u03b1",
  "kcal",
  "kj",
  "fat",
  "\u03bb\u03b9\u03c0\u03b1\u03c1\u03ac",
  "\u03bb\u03b9\u03c0\u03b1\u03c1\u03b1",
  "saturates",
  "carbohydrate",
  "carbohydrates",
  "\u03c5\u03b4\u03b1\u03c4\u03ac\u03bd\u03b8\u03c1\u03b1\u03ba\u03b5\u03c2",
  "\u03c5\u03b4\u03b1\u03c4\u03b1\u03bd\u03b8\u03c1\u03b1\u03ba\u03b5\u03c2",
  "sugars",
  "\u03c3\u03ac\u03ba\u03c7\u03b1\u03c1\u03b1",
  "\u03c3\u03b1\u03ba\u03c7\u03b1\u03c1\u03b1",
  "protein",
  "proteins",
  "\u03c0\u03c1\u03c9\u03c4\u03b5\u0390\u03bd\u03b5\u03c2",
  "\u03c0\u03c1\u03c9\u03c4\u03b5\u03b9\u03bd\u03b5\u03c2",
  "salt",
  "\u03b1\u03bb\u03ac\u03c4\u03b9",
  "\u03b1\u03bb\u03b1\u03c4\u03b9",
  "fibre",
  "fiber",
  "\u03b5\u03b4\u03ce\u03b4\u03b9\u03bc\u03b5\u03c2 \u03af\u03bd\u03b5\u03c2",
  "\u03b5\u03b4\u03c9\u03b4\u03b9\u03bc\u03b5\u03c2 \u03b9\u03bd\u03b5\u03c2",
  "per 100",
  "\u03b1\u03bd\u03ac 100",
  "\u03b1\u03bd\u03b1 100",
  "%rda",
  "\u03b4\u03b9\u03b1\u03c4\u03c1\u03bf\u03c6\u03b9\u03ba\u03ae \u03b4\u03ae\u03bb\u03c9\u03c3\u03b7",
  "\u03b4\u03b9\u03b1\u03c4\u03c1\u03bf\u03c6\u03b9\u03ba\u03b7 \u03b4\u03b7\u03bb\u03c9\u03c3\u03b7",
  "nutrition declaration",
  "nutrition facts",
];

/**
 * Phrases that only ever appear on a nutrition declaration. A single hit is
 * enough to classify the text, no numeric evidence required.
 */
const NUTRITION_DECISIVE_PHRASES = [
  "\u03b4\u03b9\u03b1\u03c4\u03c1\u03bf\u03c6\u03b9\u03ba\u03ae \u03b4\u03ae\u03bb\u03c9\u03c3\u03b7",
  "\u03b4\u03b9\u03b1\u03c4\u03c1\u03bf\u03c6\u03b9\u03ba\u03b7 \u03b4\u03b7\u03bb\u03c9\u03c3\u03b7",
  "\u03b4\u03b9\u03b1\u03c4\u03c1\u03bf\u03c6\u03b9\u03ba\u03ac \u03c3\u03c4\u03bf\u03b9\u03c7\u03b5\u03af\u03b1",
  "\u03b4\u03b9\u03b1\u03c4\u03c1\u03bf\u03c6\u03b9\u03ba\u03b1 \u03c3\u03c4\u03bf\u03b9\u03c7\u03b5\u03b9\u03b1",
  "\u03b4\u03b9\u03b1\u03c4\u03c1\u03bf\u03c6\u03b9\u03ba\u03ad\u03c2 \u03c0\u03bb\u03b7\u03c1\u03bf\u03c6\u03bf\u03c1\u03af\u03b5\u03c2",
  "\u03b4\u03b9\u03b1\u03c4\u03c1\u03bf\u03c6\u03b9\u03ba\u03b5\u03c2 \u03c0\u03bb\u03b7\u03c1\u03bf\u03c6\u03bf\u03c1\u03b9\u03b5\u03c2",
  "nutrition declaration",
  "nutrition facts",
  "nutritional information",
  "dietary information",
  "per 100 g",
  "per 100 ml",
  "\u03b1\u03bd\u03ac 100 g",
  "\u03b1\u03bd\u03b1 100 g",
  "\u03b1\u03bd\u03ac 100 ml",
  "\u03b1\u03bd\u03b1 100 ml",
];

const INGREDIENT_MARKERS = [
  "water",
  "aqua",
  "\u03bd\u03b5\u03c1\u03cc",
  "\u03bd\u03b5\u03c1\u03bf",
  "glycerin",
  "\u03b3\u03bb\u03c5\u03ba\u03b5\u03c1\u03af\u03bd\u03b7",
  "\u03b3\u03bb\u03c5\u03ba\u03b5\u03c1\u03b9\u03bd\u03b7",
  "alcohol",
  "\u03bf\u03b9\u03bd\u03bf",
  "\u03bf\u03af\u03bd\u03bf",
  "\u03b1\u03bb\u03ba\u03bf\u03cc\u03bb",
  "\u03b1\u03bb\u03ba\u03bf\u03bf\u03bb",
  "acid",
  "\u03bf\u03be\u03cd",
  "\u03bf\u03be\u03c5",
  "oil",
  "\u03ad\u03bb\u03b1\u03b9\u03bf",
  "\u03b5\u03bb\u03b1\u03b9\u03bf",
  "extract",
  "\u03ad\u03ba\u03c7\u03cd\u03bb\u03b9\u03c3\u03bc\u03b1",
  "\u03b5\u03ba\u03c7\u03c5\u03bb\u03b9\u03c3\u03bc\u03b1",
  "parfum",
  "\u03ac\u03c1\u03c9\u03bc\u03b1",
  "\u03b1\u03c1\u03c9\u03bc\u03b1",
  "fragrance",
  "sodium",
  "\u03bd\u03ac\u03c4\u03c1\u03b9\u03bf",
  "\u03bd\u03b1\u03c4\u03c1\u03b9\u03bf",
  "potassium",
  "calcium",
  "sulphate",
  "sulfate",
  "citrate",
  "chloride",
  "starch",
  "\u03ac\u03bc\u03c5\u03bb\u03bf",
  "\u03b1\u03bc\u03c5\u03bb\u03bf",
  "flour",
  "\u03b1\u03bb\u03b5\u03cd\u03c1\u03b9",
  "\u03b1\u03bb\u03b5\u03c5\u03c1\u03b9",
  "sugar",
  "\u03b6\u03ac\u03c7\u03b1\u03c1\u03b7",
  "\u03b6\u03b1\u03c7\u03b1\u03c1\u03b7",
  "salt",
  "\u03b1\u03bb\u03ac\u03c4\u03b9",
  "\u03b1\u03bb\u03b1\u03c4\u03b9",
  "milk",
  "\u03b3\u03ac\u03bb\u03b1",
  "\u03b3\u03b1\u03bb\u03b1",
  "wheat",
  "\u03c3\u03af\u03c4\u03bf\u03c2",
  "\u03c3\u03b9\u03c4\u03bf\u03c2",
  "vinegar",
  "\u03be\u03cd\u03b4\u03b9",
  "\u03be\u03c5\u03b4\u03b9",
  "preservative",
  "\u03c3\u03c5\u03bd\u03c4\u03b7\u03c1\u03b7\u03c4\u03b9\u03ba\u03cc",
  "\u03c3\u03c5\u03bd\u03c4\u03b7\u03c1\u03b7\u03c4\u03b9\u03ba\u03bf",
  "color",
  "colour",
  "\u03c7\u03c1\u03ce\u03bc\u03b1",
  "\u03c7\u03c1\u03c9\u03bc\u03b1",
  "emulsifier",
  "\u03b3\u03b1\u03bb\u03b1\u03ba\u03c4\u03c9\u03bc\u03b1\u03c4\u03b9\u03ba\u03cc",
  "\u03b3\u03b1\u03bb\u03b1\u03ba\u03c4\u03c9\u03bc\u03b1\u03c4\u03b9\u03ba\u03bf",
  "linalool",
  "limonene",
  "citronellol",
  "geraniol",
  "coumarin",
  "tocopherol",
  "tocopheryl",
  "panthenol",
  "dimethicone",
  "cetearyl",
  "phenoxyethanol",
  "butyrospermum",
  "niacinamide",
  "cocamidopropyl",
];

/**
 * A real nutrition table always pairs its vocabulary with measured values.
 * Ingredient lists mention the same words without measurement pairs.
 */
const NUTRITION_NUMERIC_UNIT_THRESHOLD = 3;

function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[\u0301\u0390\u03b0]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function isWordCharacter(character: string): boolean {
  if (!character) {
    return false;
  }

  return /[\p{L}\p{N}]/u.test(character);
}

/**
 * Whole-word containment check.
 *
 * Plain substring matching produced false positives that broke the flow:
 * "fat" matched "fatty acids", and "\u03b9\u03bd\u03b5\u03c2" matched Greek words ending in
 * -ines such as "\u03b3\u03bb\u03c5\u03ba\u03b5\u03c1\u03b9\u03bd\u03b5\u03c2". Both pushed real ingredient lists into the
 * nutrition branch.
 */
function containsWord(haystack: string, needle: string): boolean {
  if (!needle) {
    return false;
  }

  const guardStart = isWordCharacter(needle[0]);
  const guardEnd = isWordCharacter(needle[needle.length - 1]);

  let fromIndex = 0;

  for (;;) {
    const index = haystack.indexOf(needle, fromIndex);

    if (index < 0) {
      return false;
    }

    const before = index > 0 ? haystack[index - 1] : "";
    const after = haystack[index + needle.length] ?? "";

    const startOk = !guardStart || !isWordCharacter(before);
    const endOk = !guardEnd || !isWordCharacter(after);

    if (startOk && endOk) {
      return true;
    }

    fromIndex = index + 1;
  }
}

/**
 * The marker lists carry accented and unaccented spellings side by side
 * ("αλάτι"/"αλατι", "σάκχαρα"/"σακχαρα"). Both normalize to the same
 * string, so each distinct word must be counted once — otherwise a single
 * "Αλάτι" in an ingredient list scored as two nutrition words, which alone
 * met looksLikeNutritionTable's two-marker bar.
 */
function distinctNormalized(markers: string[]): string[] {
  return Array.from(new Set(markers.map(normalize))).filter(Boolean);
}

function countMarkers(text: string, markers: string[]): number {
  const normalized = normalize(text);
  let count = 0;

  for (const marker of distinctNormalized(markers)) {
    if (containsWord(normalized, marker)) {
      count += 1;
    }
  }

  return count;
}

/**
 * Counts numeric values that carry a measurement unit, e.g. "25 g",
 * "500 kcal". This is the strongest signal of a nutrition table.
 *
 * Percentages are deliberately not counted. EU food labels must state the
 * share of characterising ingredients inside the ingredient list itself
 * ("oats (46,6%), sunflower oil (12%), maize (5,7%)"), so "%" is as typical
 * of an ingredient list as of a nutrition table \u2014 and a real table always
 * carries its gram/kcal values anyway. Counting it rejected a plain cereal
 * list as a "nutrition table" once it also mentioned salt.
 */
function countNumericUnits(text: string): number {
  const normalized = text.toLowerCase();

  const matches =
    normalized.match(
      /\d+(?:[.,]\d+)?\s*(kcal|kj|mg|\u00b5g|\u03bcg|g\b|\u03b3\u03c1|ml)/g,
    ) ?? [];

  return matches.length;
}

/**
 * Every position where any heading term occurs in `text`, ascending.
 *
 * A single `indexOf` per term (the old `findHeadingMatch`) returns only the
 * *first* occurrence, and a heading word can legitimately appear more than
 * once: a footer disclaimer ("Full ingredients list available at
 * example.com") mentions the word without being a real section heading,
 * and if it happens to appear before the genuine "Ingredients:" panel in
 * OCR reading order, anchoring on it alone silently walls off the real
 * list. Returning every occurrence lets the caller try each one in turn
 * and keep the first that actually looks like an ingredient list.
 */
function findHeadingMatches(text: string): number[] {
  const normalized = normalize(text);
  const indices = new Set<number>();

  for (const heading of INGREDIENT_HEADINGS) {
    const needle = normalize(heading);

    if (!needle) {
      continue;
    }

    let fromIndex = 0;

    for (;;) {
      const idx = normalized.indexOf(needle, fromIndex);

      if (idx < 0) {
        break;
      }

      indices.add(idx);
      fromIndex = idx + 1;
    }
  }

  return Array.from(indices).sort((a, b) => a - b);
}

function isBoundaryLine(line: string): boolean {
  const normalized = normalize(line);
  return SECTION_BOUNDARIES.some((boundary) =>
    normalized.includes(normalize(boundary)),
  );
}

function stripNoiseSegments(text: string): string {
  return text
    .replace(/https?:\/\/\S+/gi, " ")
    .replace(/www\.[^\s]+/gi, " ")
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, " ")
    .replace(/\b(?:tel|telephone|phone|fax)\s*[:\-]?[^\n]+/gi, " ")
    .replace(
      /\b(?:website|manufacturer|distributor|imported by|distributed by|storage|directions|preparation|nutrition facts|recycling information)\b[^\n]*[:\-]?[^\n]*/gi,
      " ",
    )
    .replace(/\b(?:keep in|store in|best before|avoid|recycle)\b[^\n]*/gi, " ")
    .replace(/\s{2,}/g, " ")
    .trim();
}

function countNoiseMarkers(text: string): number {
  const normalized = normalize(text);
  let count = 0;

  // Distinct normalized markers only — see distinctNormalized.
  for (const normalizedMarker of distinctNormalized(NOISE_MARKERS)) {

    // Punctuation-heavy markers such as "www." or "@" cannot use word
    // boundaries, so they keep plain containment.
    const usesWordBoundary =
      isWordCharacter(normalizedMarker[0]) &&
      isWordCharacter(normalizedMarker[normalizedMarker.length - 1]);

    const hit = usesWordBoundary
      ? containsWord(normalized, normalizedMarker)
      : normalized.includes(normalizedMarker);

    if (hit) {
      count += 1;
    }
  }

  return count;
}

function countNutritionMarkers(text: string): number {
  return countMarkers(text, NUTRITION_MARKERS);
}

function countIngredientMarkers(text: string): number {
  return countMarkers(text, INGREDIENT_MARKERS);
}

function hasDecisiveNutritionPhrase(text: string): boolean {
  const normalized = normalize(text);

  return NUTRITION_DECISIVE_PHRASES.some((phrase) =>
    normalized.includes(normalize(phrase)),
  );
}

/**
 * Decides whether a block of text really is a nutrition declaration.
 *
 * Requires either an unambiguous heading phrase, or nutrition vocabulary
 * backed by several measured values. Vocabulary alone is not enough,
 * because ingredient lists legitimately mention salt, vitamins and oils.
 */
function looksLikeNutritionTable(text: string): boolean {
  if (hasDecisiveNutritionPhrase(text)) {
    return true;
  }

  const markerCount = countNutritionMarkers(text);
  const numericUnitCount = countNumericUnits(text);

  return (
    markerCount >= 2 &&
    numericUnitCount >= NUTRITION_NUMERIC_UNIT_THRESHOLD
  );
}

function hasStructuredFormat(text: string): boolean {
  const lines = text.split("\n").map((l) => l.trim());
  const nonEmptyLines = lines.filter((l) => l.length > 0);

  const commaSeparated = text.split(",").length >= 3;
  const semicolonSeparated = text.split(";").length >= 3;
  const multiline = nonEmptyLines.length >= 3;

  return commaSeparated || semicolonSeparated || multiline;
}

/**
 * Wording every food ingredient list is required or expected to carry,
 * removed before looking for marketing claims: the precautionary allergen
 * statement ("May contain nuts, soya and cereals containing gluten") and
 * the legal ingredient name "natural flavouring". Both share words with
 * real claims ("gluten free", "all natural"), and together they used to
 * reach the two-word claim threshold on an ordinary cereal label.
 */
const MANDATORY_LABEL_WORDING = [
  /may contain[^.]*/g,
  /traces? of[^.]*/g,
  /πιθαν(?:ον|ώς|ως)?\s+να\s+περιέ?χει[^.]*/g,
  /ί?ι?χνη[^.]*/g,
  /natural flavou?rings?/g,
  /natural aromas?/g,
  /containing gluten/g,
];

function isLikelyMarketingClaim(text: string): boolean {
  const normalized = MANDATORY_LABEL_WORDING.reduce(
    (current, pattern) => current.replace(pattern, " "),
    normalize(text),
  );

  const claimPatterns = [
    "suitable for",
    "low sodium",
    "low content",
    "diet",
    "gluten",
    "allergen",
    "free",
    "organic",
    "natural",
    "eco",
    "green",
  ];

  const matchingPatterns = claimPatterns.filter((p) =>
    containsWord(normalized, p),
  ).length;

  return matchingPatterns >= 2;
}

function isLikelyStorageOrDirections(text: string): boolean {
  const normalized = normalize(text);

  const storagePatterns = [
    "cool place",
    "store in",
    "keep in",
    "away from",
    "away of",
    "odours",
    "light",
    "moisture",
    "temperature",
    "\u03b1\u03c0\u03bf\u03b8\u03b7\u03ba\u03b5\u03c5\u03c3\u03b7",
    "\u03b4\u03c1\u03bf\u03c3\u03b5\u03c1\u03bf",
  ];

  const matchingPatterns = storagePatterns.filter((p) =>
    containsWord(normalized, p),
  ).length;

  return matchingPatterns >= 2;
}

/**
 * A real ingredient block either uses recognisable ingredient vocabulary or
 * reads as a structured, multi-item list (commas/semicolons/multiple
 * lines). A short boilerplate fragment produced by anchoring on the wrong
 * heading occurrence — e.g. "Made in Germany" — has neither, so this is the
 * gate that makes extractIngredientTextWithHeading reject such a fragment
 * and fall through to the next heading occurrence instead of returning it.
 */
/**
 * How many comma-separated segments a block needs before it is treated as a
 * list in its own right rather than as a sentence that happens to contain
 * commas. Four is past the point where prose ("Store in a cool, dry place
 * away from sunlight") can reach by accident.
 */
const MIN_LIST_SEGMENTS = 4;

/**
 * Evidence that a block really is a list of substances: several
 * comma-separated segments, and at least two words naming something a food
 * or cosmetic is actually made of.
 *
 * This is what lets the claim and storage filters stay strict without
 * throwing real lists away. They were written to reject a photo of the
 * *wrong panel* — pure marketing copy, or storage advice — but they run
 * against a candidate that may hold both the list and whatever else is
 * printed beside it, and almost every carton prints something beside it.
 * A gluten-free oat drink ("Water, gluten-free oats 11%, rapeseed oil,
 * acidity regulator (dipotassium phosphate), calcium, salt, emulsifier
 * (DATEM), stabilizer (gellan gum). Gluten-free and no added sugars.") was
 * discarded whole, with a complete and perfectly scoreable list in it,
 * because "gluten" and "free" together already met the claim threshold.
 */
function hasStrongIngredientListEvidence(candidate: string): boolean {
  const segments = candidate
    .split(/[,;·]/)
    .map((segment) => segment.trim())
    .filter((segment) => segment.length > 0);

  return (
    segments.length >= MIN_LIST_SEGMENTS &&
    countIngredientMarkers(candidate) >= 2
  );
}

function looksLikeRealIngredientBlock(candidate: string): boolean {
  if (candidate.length < 10) {
    return false;
  }

  if (looksLikeNutritionTable(candidate)) {
    return false;
  }

  // A block that carries its own list evidence is not disqualified by what
  // is printed next to it. One that doesn't still is: that is the case
  // these two filters exist for — a photo of nothing but claims, or
  // nothing but storage advice.
  if (!hasStrongIngredientListEvidence(candidate)) {
    if (isLikelyMarketingClaim(candidate)) {
      return false;
    }

    if (isLikelyStorageOrDirections(candidate)) {
      return false;
    }
  }

  return (
    countIngredientMarkers(candidate) >= 1 ||
    hasStructuredFormat(candidate)
  );
}

/**
 * A line holding nothing but a nutrition-table heading word. OCR that reads
 * a table column by column splits "ΔΙΑΤΡΟΦΙΚΕΣ ΠΛΗΡΟΦΟΡΙΕΣ" into
 * "ΔΙΑΤΡΟΦΙΚΕΣ" / "Ανά" / "Ανά" / "125ml" / "ΠΛΗΡΟΦΟΡΙΕΣ", so the two-word
 * SECTION_BOUNDARIES entry never matches and the ingredient block would run
 * on through the whole table. Whole-line only: "Διατροφικές ίνες
 * (ινουλίνη)" inside a list is an ingredient, not a table heading.
 */
const SPLIT_TABLE_HEADING_LINE =
  /^(?:διατροφικ(?:ες|η|α)|nutrition(?:al)?|nahrwerte|valori nutrizionali)\s*[:.]?$/;

function indexOfSplitTableHeading(text: string): number {
  let offset = 0;

  for (const line of text.split("\n")) {
    if (offset > 0 && SPLIT_TABLE_HEADING_LINE.test(normalize(line))) {
      return offset;
    }

    offset += line.length + 1;
  }

  return -1;
}

/**
 * Where a nutrition table (or the net-weight line printed just before it)
 * begins inside text that follows an ingredient heading, or -1. Tolerant of
 * OCR damage: it keys on the shape of the table, not on exact wording.
 */
function indexOfNutritionTableStart(text: string): number {
  // Lowercased and accent-stripped one character at a time, so an index found
  // here is an index into `text` (normalize() collapses whitespace).
  const normalized = Array.from(text)
    .map((character) => character.normalize("NFD")[0].toLowerCase())
    .join("");

  const patterns = [
    // Net weight / drained weight line.
    /(?:^|\n)\s*(?:καθαρο βαρος|βαρος (?:αποστ|καθαρο)|net w(?:eigh)?t)/u,
    // "Διατροφική Δήλωση/Επισήμανση/Αξία", including garbled spellings.
    /(?:^|\n|\s)δια[τθ]ρ?[οε]?φ\p{L}*\s+(?:δηλωση|επισημανση|αξια|πληροφοριες)/u,
    /nutrition(?:al)?\s+(?:declaration|information|facts)/u,
    // First energy row: "Ενέργεια 2339 kJ / 560 kcal" (value on this or the next lines).
    /(?:^|\n)\s*(?:ενεργεια|energy)[^\n]{0,20}(?:\n[^\n]{0,20}){0,2}?\d+(?:[.,]\d+)?\s*(?:kj|kcal)/u,
    // Any line carrying an energy value in kJ, whatever script OCR used for
    // the word around it ("ENEPTEIA 167 kJ" is Greek read as Latin letters).
    /(?:^|\n)[^\n]*?\d+(?:[.,]\d+)?\s*kj\b/u,
  ];

  let best = -1;

  for (const pattern of patterns) {
    const match = pattern.exec(normalized);

    if (match && (best < 0 || match.index < best)) {
      best = match.index;
    }
  }

  return best;
}

function extractIngredientBlockAtHeading(
  rawText: string,
  headingIdx: number,
): string | null {
  const afterHeading = rawText.substring(headingIdx);
  const colonIdx = afterHeading.indexOf(":");
  const newlineAfterHeading = afterHeading.indexOf("\n");

  let contentStart = 0;

  if (
    colonIdx >= 0 &&
    (newlineAfterHeading < 0 || colonIdx < newlineAfterHeading)
  ) {
    const afterColon = afterHeading
      .substring(colonIdx + 1)
      .split("\n")[0]
      .trim();

    if (afterColon.length > 0) {
      contentStart = colonIdx + 1;
    } else if (newlineAfterHeading >= 0) {
      contentStart = newlineAfterHeading + 1;
    } else {
      return null;
    }
  } else if (newlineAfterHeading >= 0) {
    contentStart = newlineAfterHeading + 1;
  } else {
    return null;
  }

  const contentAfterStart = afterHeading.substring(contentStart);

  const doubleNewlineIdx = contentAfterStart.indexOf("\n\n");
  let endIdx = contentAfterStart.length;

  if (doubleNewlineIdx >= 0) {
    endIdx = doubleNewlineIdx;
  } else {
    const normalized = normalize(contentAfterStart);

    const boundaries = SECTION_BOUNDARIES.map((b) => ({
      boundary: b,
      idx: normalized.indexOf(normalize(b)),
    }))
      .filter((b) => b.idx >= 0)
      .sort((a, b) => a.idx - b.idx);

    if (boundaries.length > 0) {
      endIdx = boundaries[0].idx;
    }
  }

  // The table is where the list ends even when OCR garbled its heading
  // ("Διαθρεπτική Επισήμανση" for "Διατροφική"), which no fixed boundary
  // phrase can anticipate: a net-weight line, a misspelt nutrition heading or
  // the first energy row (a number with kJ/kcal) all say the list is over.
  const tableStartIdx = indexOfNutritionTableStart(contentAfterStart);

  if (tableStartIdx >= 0 && tableStartIdx < endIdx) {
    endIdx = tableStartIdx;
  }

  const splitHeadingIdx = indexOfSplitTableHeading(contentAfterStart);

  if (splitHeadingIdx >= 0 && splitHeadingIdx < endIdx) {
    endIdx = splitHeadingIdx;
  }

  const ingredientBlock = contentAfterStart.substring(0, endIdx).trim();

  const cleanedBlock = ingredientBlock
    .replace(
      /\s+\b(?:more info|website|contact|tel|phone|info)\b\s*[:\-]?[\s\S]*$/i,
      "",
    )
    .trim();

  if (cleanedBlock.length < 10) {
    return null;
  }

  return cleanedBlock;
}

/**
 * Tries every heading occurrence in text order (see findHeadingMatches) and
 * keeps the first one whose extracted block actually looks like an
 * ingredient list. The common case — one heading, immediately followed by
 * the real list — resolves on the first candidate exactly as before; a
 * heading word that also shows up in incidental prose before the real
 * panel just gets skipped once its candidate fails
 * looksLikeRealIngredientBlock.
 */
function extractIngredientTextWithHeading(
  rawText: string,
): string | null {
  for (const headingIdx of findHeadingMatches(rawText)) {
    const block = extractIngredientBlockAtHeading(rawText, headingIdx);

    if (block && looksLikeRealIngredientBlock(block)) {
      return block;
    }
  }

  return null;
}

function extractIngredientTextWithoutHeading(
  rawText: string,
): string | null {
  if (rawText.length < 15) {
    return null;
  }

  const lines = rawText
    .split(/\n+/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

  let startIndex = -1;

  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index];
    const compact = normalize(line);

    const looksIngredientLike =
      countIngredientMarkers(compact) >= 1 ||
      /[,;]|\(|\)|%|\d\s*%|\b(?:water|\u03bd\u03b5\u03c1\u03cc|glycerin|\u03b6\u03ac\u03c7\u03b1\u03c1\u03b7|sugar|salt|\u03b1\u03bb\u03ac\u03c4\u03b9|oil|extract|acid|parfum|flavour|aroma|\u03b1\u03c1\u03c9\u03bc\u03b1|\u03b2\u03bf\u03cd\u03c4\u03c5\u03c1\u03bf|\u03b2\u03bf\u03c5\u03c4\u03c5\u03c1\u03bf)\b/i.test(
        line,
      );

    if (looksIngredientLike) {
      startIndex = index;
      break;
    }
  }

  if (startIndex < 0) {
    return null;
  }

  // The first line naming an ingredient is not always where the list
  // starts. On a carton with no heading, the product description runs into
  // it — "Gluten-free oat drink / with added calcium. / Water, oats 11%,
  // ..." — and "with added calcium." matches on the word calcium alone,
  // dragging a sentence fragment into the stored list and shifting every
  // ingredient's position by one.
  //
  // A line that ends a sentence and holds no separator is prose, not the
  // first item of a list, so the list starts at the next candidate line.
  // A bare "Aqua" opening a cosmetic list has no full stop and is left
  // exactly where it is.
  while (
    startIndex + 1 < lines.length &&
    /\.$/.test(lines[startIndex]) &&
    !/[,;]/.test(lines[startIndex])
  ) {
    startIndex += 1;
  }

  const tail: string[] = [];

  for (const line of lines.slice(startIndex)) {
    // Once ingredient lines have been collected, the first manufacturer /
    // website / origin line marks the label's footer: everything from there
    // on is legal boilerplate, not more ingredients. Cutting here instead of
    // judging the whole tail matters because a cosmetic's footer ("GmbH",
    // "www.brand.de", "Made in Germany") alone reaches the noise threshold
    // below, which used to throw away a perfectly good list sitting above
    // it whenever the photo cropped off the "Ingredients:" heading.
    if (tail.length > 0 && countNoiseMarkers(line) >= 1) {
      break;
    }

    if (!isBoundaryLine(line)) {
      tail.push(line);
    }
  }

  const candidate = stripNoiseSegments(tail.join("\n").trim());

  if (countNoiseMarkers(candidate) >= 2) {
    return null;
  }

  if (candidate.length < 12) {
    return null;
  }

  // The same test the heading path applies, and now literally the same
  // code: this used to carry its own copy of the nutrition-table, claim and
  // storage vetoes, so the gluten-free-oat-drink bug had to be fixed in two
  // places or it would only be half fixed — a label with a heading scored,
  // the identical label without one did not.
  if (!looksLikeRealIngredientBlock(candidate)) {
    return null;
  }

  if (
    countIngredientMarkers(candidate) < 2 &&
    !/[,:;]|\(|\)|%/.test(candidate)
  ) {
    return null;
  }

  return candidate;
}

/**
 * Sentences that follow an ingredient list on the label but are not part of
 * it: precautionary allergen statements, production claims, storage and
 * date advice. Matched against the normalized start of a sentence.
 */
const TRAILING_STATEMENT_PREFIXES = [
  "πιθανον να περιεχει",
  "μπορει να περιεχει",
  "ενδεχεται να περιεχει",
  "περιεχει ιχνη",
  "ιχνη",
  "may contain",
  "traces of",
  "contains traces",
  "για να παραχθουν",
  "παραγεται ",
  "παρασκευαζεται ",
  "προελευση γαλακτος",
  "made with",
  "prepared with",
  "φυλασσεται",
  "διατηρειται",
  "store in",
  "keep in",
  "best before",
  "αναλωση κατα προτιμηση",
];

// "Συστατικά:", "Συστατικά/Ingredients:", "INCI:", "Σύνθεση:" ...
const LEADING_INGREDIENT_HEADING =
  /^\s*(?:συστατικ[άα]|ingredients?|ingr[ée]dients|inci|zutaten|ingredienti|ingredientes|σ[ύυ]νθεση|composition)(?:\s*\/\s*[\p{L} ]+)?\s*[:：\-–]\s*/iu;

// Leftovers of an adjacent table at the end of the block: a lone "%", a
// column header such as "Ανά 30g+" / "per 100 g", or a stray cell value
// ("100g") that the column-by-column read left hanging under the list.
//
// Deliberately not "has no two consecutive letters": that also swallowed a
// final ingredient named as an E-number ("..., ε150d", "..., e250."), which
// costs a deduction now that this text is what gets scored.
function isTrailingTableFragment(line: string): boolean {
  return (
    !/\p{L}/u.test(line) ||
    /^(?:αν[άα]|per)\s+\d/iu.test(line) ||
    /^\d+(?:[.,]\d+)?\s*(?:g|gr|γρ|mg|ml|kj|kcal)$/i.test(line)
  );
}

/**
 * The ingredient list as a person would write it down: one line, words that
 * the print wrapped with a hyphen rejoined, no "Ingredients:" heading, and
 * nothing after the list itself (allergen "may contain" statement, "100 g
 * made with 63 g wholegrain", storage advice, table column headers).
 *
 * This is what gets stored as `sourceText` — the "Κείμενο συστατικών" field
 * in the PIM and the input the score is recomputed from — so it must read
 * as an ingredient list, not as a raw OCR block. The model still receives
 * the uncleaned block: the precautionary allergen statement matters to it.
 *
 * Never returns less than it was given something to work with: if cleaning
 * would leave nothing, the trimmed input comes back unchanged.
 */
export function cleanIngredientText(text: string): string {
  const lines = text
    // "Ιμβερτοποιη-\nμένο" → "Ιμβερτοποιημένο", "TE-\nTRAMETHYL" → "TETRAMETHYL"
    .replace(/(\p{L})-[ \t]*\r?\n[ \t]*(\p{L})/gu, "$1$2")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

  while (lines.length > 1 && isTrailingTableFragment(lines[lines.length - 1])) {
    lines.pop();
  }

  const joined = lines
    .join(" ")
    .replace(/\s{2,}/g, " ")
    .replace(LEADING_INGREDIENT_HEADING, "")
    .trim();

  // The maker's line can follow without a full stop before it.
  const sentences = joined
    .replace(/(?<=\p{Ll})\s+(?=(?:Παρ[άα]γεται|Παρασκευ[άα]ζεται)\s)/gu, ". ")
    .split(/(?<=[.;])\s+/);

  const cutAt = sentences.findIndex(
    (sentence, index) =>
      index > 0 &&
      TRAILING_STATEMENT_PREFIXES.some((prefix) =>
        normalize(sentence).startsWith(prefix),
      ),
  );

  const kept = (cutAt > 0 ? sentences.slice(0, cutAt) : sentences)
    .join(" ")
    .trim();

  return kept.length > 0 ? kept : text.trim();
}

export function extractIngredientText(
  rawText: string,
  ocrConfidence: number,
): IngredientTextResult {
  if (!rawText || rawText.trim().length === 0) {
    return {
      rawText,
      ingredientText: null,
      labelType: "unknown",
      confidence: 0,
      isValid: false,
      reasons: ["\u039a\u03b5\u03bd\u03cc \u03ba\u03b5\u03af\u03bc\u03b5\u03bd\u03bf"],
    };
  }

  const trimmed = rawText.trim();
  const reasons: string[] = [];

  const hasNutritionContent = looksLikeNutritionTable(trimmed);

  const withHeading = extractIngredientTextWithHeading(trimmed);

  if (withHeading) {
    const labelType =
      hasNutritionContent && countIngredientMarkers(withHeading) >= 2
        ? "mixed"
        : "ingredients";

    return {
      rawText: trimmed,
      ingredientText: withHeading,
      labelType,
      confidence: Math.min(ocrConfidence * 0.98, 0.95),
      isValid: true,
      reasons: ["\u0395\u03bd\u03c4\u03bf\u03c0\u03af\u03c3\u03c4\u03b7\u03ba\u03b5 heading \u03c3\u03c5\u03c3\u03c4\u03b1\u03c4\u03b9\u03ba\u03ce\u03bd"],
    };
  }

  const withoutHeading = extractIngredientTextWithoutHeading(trimmed);

  if (withoutHeading) {
    return {
      rawText: trimmed,
      ingredientText: withoutHeading,
      labelType:
        hasNutritionContent && countIngredientMarkers(withoutHeading) >= 2
          ? "mixed"
          : "ingredients",
      confidence: Math.min(ocrConfidence * 0.8, 0.85),
      isValid: true,
      reasons: ["\u0394\u03b5\u03ba\u03c4\u03cc \u03c7\u03c9\u03c1\u03af\u03c2 heading (\u03b1\u03c1\u03ba\u03b5\u03c4\u03ac \u03c3\u03b7\u03bc\u03ac\u03b4\u03b9\u03b1)"],
    };
  }

  // Reaching here means no ingredient block could be isolated. Only now is
  // it safe to call the whole text a nutrition table.
  if (hasNutritionContent) {
    return {
      rawText: trimmed,
      ingredientText: null,
      labelType: "nutrition",
      confidence: ocrConfidence,
      isValid: false,
      reasons: ["\u0394\u03b9\u03b1\u03c4\u03c1\u03bf\u03c6\u03b9\u03ba\u03cc\u03c2 \u03c0\u03af\u03bd\u03b1\u03ba\u03b1\u03c2, \u03cc\u03c7\u03b9 \u03bb\u03af\u03c3\u03c4\u03b1 \u03c3\u03c5\u03c3\u03c4\u03b1\u03c4\u03b9\u03ba\u03ce\u03bd"],
    };
  }

  if (countNoiseMarkers(trimmed) >= 2) {
    reasons.push("\u03a0\u03bf\u03bb\u03cd \u03b8\u03cc\u03c1\u03c5\u03b2\u03bf\u03c2 (URLs, \u03b4\u03b9\u03b5\u03c5\u03b8\u03cd\u03bd\u03c3\u03b5\u03b9\u03c2, \u03c4\u03b7\u03bb\u03ad\u03c6\u03c9\u03bd\u03b1)");
  }

  if (countIngredientMarkers(trimmed) < 2) {
    reasons.push("\u0391\u03bd\u03b5\u03c0\u03b1\u03c1\u03ba\u03ae \u03c3\u03b7\u03bc\u03ac\u03b4\u03b9\u03b1 \u03c3\u03c5\u03c3\u03c4\u03b1\u03c4\u03b9\u03ba\u03ce\u03bd");
  }

  if (!hasStructuredFormat(trimmed)) {
    reasons.push("\u0394\u03b5\u03bd \u03ad\u03c7\u03b5\u03b9 \u03b4\u03bf\u03bc\u03ae \u03bb\u03af\u03c3\u03c4\u03b1\u03c2 (\u03ba\u03cc\u03bc\u03bc\u03b1\u03c4\u03b1, \u03b3\u03c1\u03b1\u03bc\u03bc\u03ad\u03c2, \u03ba\u03bb\u03c0)");
  }

  if (isLikelyMarketingClaim(trimmed)) {
    reasons.push("\u03a6\u03b1\u03af\u03bd\u03b5\u03c4\u03b1\u03b9 marketing claim");
  }

  if (isLikelyStorageOrDirections(trimmed)) {
    reasons.push("\u03a6\u03b1\u03af\u03bd\u03b5\u03c4\u03b1\u03b9 \u03bf\u03b4\u03b7\u03b3\u03af\u03b5\u03c2 \u03b1\u03c0\u03bf\u03b8\u03ae\u03ba\u03b5\u03c5\u03c3\u03b7\u03c2");
  }

  return {
    rawText: trimmed,
    ingredientText: null,
    labelType: "unknown",
    confidence: 0,
    isValid: false,
    reasons:
      reasons.length > 0
        ? reasons
        : ["\u0394\u03b5\u03bd \u03b5\u03bd\u03c4\u03bf\u03c0\u03af\u03c3\u03c4\u03b7\u03ba\u03b5 \u03b5\u03c0\u03b1\u03c1\u03ba\u03ae\u03c2 \u03bb\u03af\u03c3\u03c4\u03b1 \u03c3\u03c5\u03c3\u03c4\u03b1\u03c4\u03b9\u03ba\u03ce\u03bd"],
  };
}
