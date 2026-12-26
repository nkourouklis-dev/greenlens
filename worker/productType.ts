/**
 * Food or cosmetic, judged from the ingredient words alone. Shared by the
 * Worker (scoring) and the review screen (whether to ask for a nutrition
 * table at all).
 */
export function detectProductType(
  text: string,
): "food" | "cosmetic" | "unknown" {
  const normalized = text.toLowerCase();

  const foodMarkers = [
    "ξύδι",
    "ξυδι",
    "vinegar",
    "οίνο",
    "οινο",
    "wine",
    "αλεύρι",
    "αλευρι",
    "flour",
    "ζάχαρη",
    "ζαχαρη",
    "sugar",
    "γάλα",
    "γαλα",
    "milk",
    "τυρί",
    "τυρι",
    "cheese",
    "ελαιόλαδο",
    "ελαιολαδο",
    "olive oil",
    "ντομάτα",
    "ντοματα",
    "tomato",
    "κρεμμύδι",
    "κρεμμυδι",
    "onion",
    "σκόρδο",
    "σκορδο",
    "garlic",
    "αλάτι",
    "αλατι",
    "salt",
    "πιπέρι",
    "πιπερι",
    "pepper",
    "κακάο",
    "κακαο",
    "cocoa",
    "σιτάρι",
    "σιταρι",
    "wheat",
    "βούτυρο",
    "βουτυρο",
    "yeast",
    "μαγιά",
    "μαγια",
    "starch",
    "άμυλο",
    "αμυλο",
  ];

  const cosmeticMarkers = [
    "aqua",
    "cetearyl",
    "phenoxyethanol",
    "dimethicone",
    "parfum",
    "sodium laureth",
    "sodium lauryl",
    "panthenol",
    "tocopheryl",
    "butyrospermum",
    "hyaluronic",
    "niacinamide",
    "isohexadecane",
    "cocamidopropyl",
    "benzyl alcohol",
    "linalool",
    "limonene",
    "citronellol",
    "paraffinum",
    "petrolatum",
    "lanolin",
    "zinc oxide",
    "propylene glycol",
    "benzyl benzoate",
    "sorbitan",
    "glyceryl stearate",
    "methylparaben",
    "propylparaben",
    "ceteareth",
    "stearyl alcohol",
    "carbomer",
  ];

  const foodScore = foodMarkers.filter(
    (marker) => normalized.includes(marker),
  ).length;

  const cosmeticScore = cosmeticMarkers.filter(
    (marker) => normalized.includes(marker),
  ).length;

  if (foodScore === 0 && cosmeticScore === 0) {
    return "unknown";
  }

  if (foodScore > cosmeticScore) {
    return "food";
  }

  if (cosmeticScore > foodScore) {
    return "cosmetic";
  }

  return "unknown";
}

/**
 * Words only a food label uses, in the languages packs sold in Greece carry.
 * Consulted when the short marker list above finds nothing on either side: a
 * German chocolate, a cola or a tomato passata used to end up "unknown" and
 * lose its score.
 */
const FOOD_WORDS =
  /(?:χυμο[ςιυ]|πηκτινη|ερυθριτολη|στεβιολη|γλυκαντικ|τοματα|σιμιγδαλι|βρωμη|κριθαρ|αραβοσιτ|ρυθμιστη[ςσ]? οξυτητα|ανθρακουχο νερο|(?:ανθεων|θυμαρισιο|ελατησιο|πευκοθυμαρο) μελι|μελι (?:ανθεων|θυμαρισιο|ελατ|πευκ)|\b(?:maltodextrin|glucose syrup|acidity regulator|acidifiers?|sweeteners?|carbonated water|sparkling water|fruit juice|oats?|barley|rice flour|zucker|weizen\w*|\w*milch\w*|kakao\w*|palmol|azucar|harina|leche|agua carbonatada|acidulante|sucre|farine|ble|lait|jus de|zucchero|farina|latte|semola|grano duro|durum|psenic\w*|secer|mleko)\b)/u;

function fold(text: string): string {
  return text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}

/**
 * The type used for scoring. The label's own words decide; when they do not,
 * wording found only on foods, or a nutrition table (which cosmetics never
 * print), settles it. A label with cosmetic wording is never turned into a
 * food here, and one with no evidence either way stays "unknown", which gets
 * no score.
 */
export function resolveProductType(
  text: string,
  context: { title?: string | null; hasNutrition?: boolean } = {},
): "food" | "cosmetic" | "unknown" {
  const detected = detectProductType(text);

  if (detected !== "unknown") return detected;
  if (context.hasNutrition) return "food";
  if (/\b(?:aqua|parfum)\b/i.test(text)) return "unknown";

  return FOOD_WORDS.test(fold(`${context.title ?? ""} ${text}`))
    ? "food"
    : "unknown";
}
