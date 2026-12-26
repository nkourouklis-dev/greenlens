/**
 * EU allergen layer — informational, never punitive.
 *
 * The 14 allergen groups that EU regulation 1169/2011 requires a label to
 * declare (gluten, milk, egg, sulphites, nuts, sesame, soy, ...) are exactly
 * the ones a normal food already prints in bold. Their presence is a fact
 * about who can eat the product, not a defect of the product, so this module
 * exists to:
 *
 *   1. recognise a finding whose *only* stated concern is "this is a known
 *      allergen", and
 *   2. turn the whole set of them into one notice line instead of N
 *      near-identical "Προσοχή -4" cards.
 *
 * Two safety rails keep this from silently excusing real problems:
 *   - only an ingredient matching one of the 14 official groups can ever be
 *     neutralised, so parabens, sulfates, azo colourants, sweeteners and the
 *     rest are structurally out of reach;
 *   - a finding that states any *additional* concern (carcinogenicity,
 *     toxicity, undeclared quantity, artificial additive, excess) keeps its
 *     severity and therefore its deduction.
 */

import { foreignAllergens } from "./labelLanguages";

export type AllergenKey =
  | "gluten"
  | "crustaceans"
  | "eggs"
  | "fish"
  | "peanuts"
  | "soybeans"
  | "milk"
  | "nuts"
  | "celery"
  | "mustard"
  | "sesame"
  | "sulphites"
  | "lupin"
  | "molluscs";

export interface AllergenGroup {
  key: AllergenKey;
  label: string;
  patterns: string[];
  /** Look-alikes that must never count as this allergen. */
  exclusions?: string[];
}

/**
 * Patterns are matched at word start against accent-stripped lowercase text,
 * so a stem like "σιταρ" covers σιτάρι/σιταριού without matching mid-word
 * noise.
 */
const ALLERGEN_GROUPS: AllergenGroup[] = [
  {
    key: "gluten",
    label: "Γλουτένη (σιτηρά)",
    patterns: [
      "γλουτεν",
      "σιταρ",
      "σιτου",
      "σιτος",
      "σταρι",
      "σιτηρ",
      "δημητριακ",
      "αλευρ",
      "σιμιγδαλ",
      "κριθαρ",
      "σικαλ",
      "βρωμη",
      "βυνη",
      "κριθη",
      "καμουτ",
      "σειταν",
      "gluten",
      "wheat",
      "barley",
      "rye",
      "oat",
      "spelt",
      "semolina",
      "durum",
      "triticum",
      "flour",
      "malt",
    ],
    // Naturally gluten-free flours share the αλεύρι/flour stem.
    exclusions: [
      "αλευρι ρυζιου",
      "αλευρι καλαμποκιου",
      "rice flour",
      "corn flour",
      "almond flour",
    ],
  },
  {
    key: "milk",
    label: "Γαλακτοκομικά",
    patterns: [
      "γαλα",
      "γαλακτ",
      "λακτοζ",
      "τυρι",
      "γιαουρτ",
      // Not the bare word: "ανά φέτα" in a nutrition table is a slice.
      "φετα π",
      "φετα τυρ",
      "φετα ελλην",
      "μυζηθρ",
      "ανθοτυρ",
      "μοτσαρελ",
      "παρμεζαν",
      "γραβιερ",
      "κασερι",
      "ρικοτα",
      "μασκαρπον",
      "κεφιρ",
      "καζειν",
      "καζεϊν",
      "milk",
      "lactose",
      "whey",
      "casein",
      "cheese",
      "yogurt",
      "yoghurt",
    ],
    // Emulsifiers and lactic acid share the γάλα/lact- stem without being milk.
    exclusions: [
      // A slice, not the cheese.
      "φετα πορτοκαλ",
      "φετα πεπον",
      "φετα πιτ",
      "γαλακτωματοποι",
      "γαλακτικ",
      "emulsifier",
      "lactic",
      "lactobacill",
      // Plant drinks are not milk.
      "almond milk",
      "oat milk",
      "soy milk",
      "soya milk",
      "rice milk",
      "coconut milk",
      "γαλα αμυγδαλου",
      "γαλα βρωμησ",
      "γαλα σογιασ",
      "γαλα καρυδασ",
      "φυτικο γαλα",
    ],
  },
  {
    key: "eggs",
    label: "Αυγό",
    patterns: ["αυγ", "αβγ", "ωα", "ωοσκον", "ωολευκ", "μαγιονεζ", "egg", "ovalbumin", "albumen"],
  },
  {
    key: "sulphites",
    label: "Θειώδη",
    patterns: [
      "θειωδ",
      "μεταδιθειωδ",
      "μεταθειωδ",
      "so2",
      "διοξειδιο του θειου",
      "sulphite",
      "sulfite",
      "metabisulphite",
      "metabisulfite",
      "sulphur dioxide",
      "sulfur dioxide",
      "e220",
      "e221",
      "e222",
      "e223",
      "e224",
      "e226",
      "e227",
      "e228",
    ],
  },
  {
    key: "nuts",
    label: "Ξηροί καρποί",
    patterns: [
      "αμυγδαλ",
      "φουντουκ",
      "καρυδι",
      "καρυδα",
      "καρυδο",
      "κασιου",
      "ανακαρδι",
      "πεκαν",
      "μακανταμ",
      // The wording of Regulation 1169/2011, in the cases a label uses.
      "καρποι με κελυφ",
      "καρπους με κελυφ",
      "καρπων με κελυφ",
      "καρπος με κελυφ",
      "κελυφωτ",
      "ακροδρυ",
      "ξηροι καρποι",
      "ξηρους καρπους",
      "ξηρων καρπων",
      "φιστικι αιγινης",
      "almond",
      "hazelnut",
      "walnut",
      "cashew",
      "pecan",
      "macadamia",
      "pistachio",
      "brazil nut",
      "tree nut",
    ],
  },
  {
    key: "peanuts",
    label: "Αράπικο φιστίκι",
    patterns: [
      "αραπικ",
      "αραχιδ",
      "φυστικοβουτυρ",
      "peanut",
      "arachis",
      "groundnut",
    ],
  },
  {
    key: "sesame",
    label: "Σουσάμι",
    patterns: ["σουσαμ", "σησαμ", "ταχιν", "sesame", "tahini", "sesamum"],
  },
  {
    key: "soybeans",
    label: "Σόγια",
    patterns: ["σογια", "σογιελ", "τοφου", "soy", "soja", "tofu", "edamame"],
  },
  {
    key: "celery",
    label: "Σέλινο",
    patterns: ["σελιν", "celery", "celeriac", "apium"],
  },
  {
    key: "mustard",
    label: "Μουστάρδα",
    patterns: ["μουσταρδ", "σιναπ", "mustard", "sinapis"],
  },
  {
    key: "lupin",
    label: "Λούπινο",
    patterns: ["λουπιν", "lupin", "lupine"],
  },
  {
    key: "fish",
    label: "Ψάρι",
    patterns: [
      "ψαρι",
      "ιχθυ",
      "τονο",
      "σολομ",
      "γαυρ",
      "αντσουγ",
      "αντζουγ",
      "σαρδελ",
      "σκουμπρ",
      "ρεγγα",
      "λαυρακ",
      "τσιπουρ",
      "πεστροφ",
      "μπακαλιαρ",
      "fish",
      "tuna",
      "salmon",
      "anchov",
    ],
  },
  {
    key: "crustaceans",
    label: "Καρκινοειδή",
    patterns: [
      "γαριδ",
      "καβουρ",
      "αστακ",
      "καρκινοειδ",
      "καραβιδ",
      "μαλακοστρακ",
      "οστρακοδερμ",
      "shrimp",
      "prawn",
      "crab",
      "lobster",
      "crustace",
    ],
  },
  {
    key: "molluscs",
    label: "Μαλάκια",
    patterns: [
      "μυδι",
      "καλαμαρ",
      "χταποδ",
      "στρειδ",
      "σουπι",
      "σαλιγκαρ",
      "μαλακι",
      "mollusc",
      "mussel",
      "squid",
      "octopus",
      "oyster",
      "snail",
    ],
  },
];

/**
 * The 26 fragrance substances EU cosmetics regulation (1223/2009, Annex III)
 * requires labelling by name above a concentration threshold — the
 * cosmetics-world counterpart to the 14 food allergen groups above. Unlike
 * food allergens, these are labelled by their INCI (Latin-script) name
 * everywhere in the EU regardless of local language, so patterns are
 * English/Latin only.
 *
 * This exists so `addDeclaredAllergens` never has to trust an arbitrary
 * AI-supplied name as "an official EU allergen" — see the regression this
 * guards against: an AI once put "Benzalkonium Chloride" (an antiseptic,
 * not a legally designated allergen) in `potentialAllergens`, and the old
 * unconditional raw-name fallback displayed it as one.
 */
// Order matters: "cinnamal" alone is a word-boundary substring of both
// "amyl cinnamal" and "hexyl cinnamal", so those two more specific
// compounds must be checked first or their text would wrongly match the
// bare "Cinnamal" entry instead.
const FRAGRANCE_ALLERGENS: Array<{ label: string; patterns: string[] }> = [
  { label: "Amyl Cinnamal", patterns: ["amyl cinnamal", "amylcinnamaldehyde"] },
  { label: "Hexyl Cinnamal", patterns: ["hexyl cinnamal", "hexylcinnamaldehyde", "hexyl cinnamic aldehyde"] },
  { label: "Amylcinnamyl Alcohol", patterns: ["amylcinnamyl alcohol"] },
  { label: "Anise Alcohol", patterns: ["anise alcohol", "anisyl alcohol"] },
  { label: "Benzyl Alcohol", patterns: ["benzyl alcohol"] },
  { label: "Benzyl Benzoate", patterns: ["benzyl benzoate"] },
  { label: "Benzyl Cinnamate", patterns: ["benzyl cinnamate"] },
  { label: "Benzyl Salicylate", patterns: ["benzyl salicylate"] },
  { label: "Cinnamal", patterns: ["cinnamal", "cinnamaldehyde"] },
  { label: "Cinnamyl Alcohol", patterns: ["cinnamyl alcohol"] },
  { label: "Citral", patterns: ["citral"] },
  { label: "Citronellol", patterns: ["citronellol"] },
  { label: "Coumarin", patterns: ["coumarin"] },
  { label: "Eugenol", patterns: ["eugenol"] },
  { label: "Farnesol", patterns: ["farnesol"] },
  { label: "Geraniol", patterns: ["geraniol"] },
  { label: "Hydroxycitronellal", patterns: ["hydroxycitronellal"] },
  {
    label: "Hydroxyisohexyl 3-Cyclohexene Carboxaldehyde (HICC)",
    patterns: ["hydroxyisohexyl 3-cyclohexene carboxaldehyde", "hydroxyisohexyl cyclohexene carboxaldehyde", "lyral"],
  },
  { label: "Isoeugenol", patterns: ["isoeugenol"] },
  { label: "Limonene", patterns: ["limonene", "d-limonene"] },
  { label: "Linalool", patterns: ["linalool"] },
  { label: "Methyl 2-Octynoate", patterns: ["methyl 2-octynoate", "methyl heptine carbonate"] },
  { label: "Alpha-Isomethyl Ionone", patterns: ["alpha-isomethyl ionone", "alpha isomethyl ionone"] },
  { label: "Evernia Furfuracea Extract (Treemoss)", patterns: ["evernia furfuracea", "treemoss"] },
  { label: "Evernia Prunastri Extract (Oakmoss)", patterns: ["evernia prunastri", "oakmoss"] },
  {
    label: "Butylphenyl Methylpropional (Lilial)",
    patterns: ["butylphenyl methylpropional", "butylphenyl methylpropionaldehyde", "lilial"],
  },
];

export function matchFragranceAllergen(text: string): string | null {
  const normalized = normalizeForMatching(text);

  for (const substance of FRAGRANCE_ALLERGENS) {
    if (matchesAny(normalized, substance.patterns)) {
      return substance.label;
    }
  }

  return null;
}

/** Wording that means "allergy/intolerance", the only concern this layer neutralises. */
const ALLERGY_KEYWORDS = [
  "αλλεργ",
  "δυσανεξ",
  "ευαισθησ",
  "ευαισθητ",
  "κοιλιοκακ",
  "γλουτεν",
  "λακτοζ",
  "allerg",
  "intoler",
  "celiac",
  "coeliac",
  "sensitiv",
  "lactose",
];

/**
 * Wording that means the finding is about something *beyond* being a known
 * allergen. Any hit keeps the finding's original severity and deduction.
 */
const REAL_CONCERN_KEYWORDS = [
  "καρκιν",
  "τοξικ",
  "υπερβολικ",
  "υπερβολη",
  "μη δηλωμ",
  "αδηλωτ",
  "αδιευκρινιστ",
  "απαγορευ",
  "νοθε",
  "ορμον",
  "ενδοκριν",
  "παραβεν",
  "τεχνητ",
  "συνθετικ",
  "χρωστικ",
  "γλυκαντικ",
  "ενισχυτικο γευσ",
  "υδρογονωμ",
  "trans",
  "carcinog",
  "toxic",
  "excessive",
  "undeclared",
  "banned",
  "paraben",
  "artificial",
  "synthetic",
  "colorant",
  "sweetener",
  "hydrogenated",
];

export interface AllergenNotice {
  traceLabels?: string[];
  cereals?: string[];
  conflict?: boolean;
  /**
   * One of the 14 food group keys for a matched food allergen, or the
   * accent-stripped label for a matched EU cosmetic fragrance allergen
   * (see FRAGRANCE_ALLERGENS) — never an arbitrary, unverified name.
   */
  keys: string[];
  labels: string[];
  headline: string;
  note: string;
}

export interface AllergenFindingLike {
  normalizedName: string;
  severity: "positive" | "info" | "attention" | "high_attention" | "unknown";
  title: string;
  explanation: string;
}

const NOTICE_NOTE =
  "Αν έχεις αλλεργία, έλεγξε πάντα τη συσκευασία.";

/** Lowercases and strips accents so Greek and Latin text match the same stems. */
export function normalizeForMatching(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/ς/g, "σ");
}

function containsAtWordStart(haystack: string, needle: string): boolean {
  const index = haystack.indexOf(needle);

  if (index < 0) {
    return false;
  }

  let cursor = index;

  while (cursor >= 0) {
    const before = cursor === 0 ? "" : haystack[cursor - 1];

    if (before === "" || !/[a-z0-9α-ω]/.test(before)) {
      return true;
    }

    cursor = haystack.indexOf(needle, cursor + 1);
  }

  return false;
}

function matchesAny(haystack: string, needles: string[]): boolean {
  // The haystack has every "ς" folded to "σ"; a needle written with one
  // ("ξηρους καρπους") would otherwise never match anything.
  return needles.some((needle) =>
    containsAtWordStart(haystack, needle.replace(/ς/g, "σ")),
  );
}

/**
 * Returns the EU allergen group named by `text`, or null. Matching is on the
 * ingredient/nutrient name — never on the explanation, so an ingredient does
 * not become "an allergen" just because the AI mentioned allergies.
 */
export function matchAllergenGroup(text: string): AllergenGroup | null {
  const normalized = normalizeForMatching(text);

  for (const group of ALLERGEN_GROUPS) {
    if (group.exclusions && matchesAny(normalized, group.exclusions)) {
      continue;
    }

    if (matchesAny(normalized, group.patterns)) {
      return group;
    }
  }

  const [foreign] = foreignAllergens(text);

  return ALLERGEN_GROUPS.find((group) => group.key === foreign) ?? null;
}

/** Whether a notice key is one of the 14 food groups, not a fragrance. */
export function isFoodAllergenKey(key: string): boolean {
  return ALLERGEN_GROUPS.some((group) => group.key === key);
}

function statesRealConcern(text: string): boolean {
  return matchesAny(normalizeForMatching(text), REAL_CONCERN_KEYWORDS);
}

function statesAllergyOnly(text: string): boolean {
  return matchesAny(normalizeForMatching(text), ALLERGY_KEYWORDS);
}

/**
 * True when the finding is "Προσοχή, αυτό είναι γάλα/σιτάρι/αυγό" and nothing
 * more: a recognised EU allergen, flagged at plain `attention`, explained
 * purely in allergy terms. `high_attention` is deliberately left alone — the
 * parser only accepts it with real evidence attached.
 */
export function isAllergenDeclarationOnly(
  finding: AllergenFindingLike,
  displayName: string,
): boolean {
  if (finding.severity !== "attention") {
    return false;
  }

  if (matchAllergenGroup(`${displayName} ${finding.normalizedName}`) === null) {
    return false;
  }

  const reason = `${finding.title} ${finding.explanation}`;

  return statesAllergyOnly(reason) && !statesRealConcern(reason);
}

/**
 * Downgrades allergen-declaration findings to `info` (so no path can deduct
 * for them) and collects every recognised allergen into a single notice.
 *
 * Returns new objects; the input array is not mutated.
 */
export function classifyAllergenFindings<F extends AllergenFindingLike>(
  findings: F[],
  displayName: (finding: F) => string,
  extraAllergenNames: string[] = [],
): { findings: F[]; notice: AllergenNotice | null } {
  const groups = new Map<string, string>();

  const classified = findings.map((finding): F => {
    const name = displayName(finding);
    const group = matchAllergenGroup(`${name} ${finding.normalizedName}`);

    if (group) {
      groups.set(group.key, group.label);
    }

    if (!group || !isAllergenDeclarationOnly(finding, name)) {
      return finding;
    }

    // Same finding, three fields rewritten — the cast just tells the
    // compiler the shape survives, since F is only known by its constraint.
    return {
      ...finding,
      severity: "info",
      title: `Δηλωμένο αλλεργιογόνο: ${group.label}`,
      // The unified notice carries the explanation once, so the per-card
      // "Μπορεί να προκαλέσει αλλεργία" boilerplate is dropped here.
      explanation: "",
    } as F;
  });

  addDeclaredAllergens(groups, extraAllergenNames);

  return { findings: classified, notice: buildNotice(groups) };
}

/**
 * Records every name the AI (or the ingredient text itself) already calls
 * an allergen. A name matching one of the 14 EU food groups is folded into
 * that group; a name matching one of the 26 EU cosmetic fragrance
 * allergens is kept under its own label.
 *
 * Anything matching *neither* list is dropped, deliberately — the AI's
 * `potentialAllergens` field isn't reliably restricted to actual legal
 * allergens (it has been observed containing things like "Benzalkonium
 * Chloride", an antiseptic with irritant potential but not an EU-declared
 * allergen), so treating any unmatched name as "an officially recognised
 * EU allergen" — which the notice explicitly claims — would be a false
 * regulatory claim, not just a missed one.
 */
function addDeclaredAllergens(
  groups: Map<string, string>,
  names: string[],
): void {
  for (const name of names) {
    const trimmed = name.trim();

    if (!trimmed) {
      continue;
    }

    const group = matchAllergenGroup(trimmed);

    if (group) {
      groups.set(group.key, group.label);
      continue;
    }

    const fragranceLabel = matchFragranceAllergen(trimmed);

    if (fragranceLabel) {
      groups.set(normalizeForMatching(fragranceLabel), fragranceLabel);
    }
  }
}

function buildNotice(groups: Map<string, string>): AllergenNotice | null {
  if (groups.size === 0) {
    return null;
  }

  // Stable, registry order for the 14 food groups, then anything else
  // (e.g. named fragrance allergens) in discovery order — so the same
  // product always reads the same way.
  const registryKeys = ALLERGEN_GROUPS.map((group) => group.key as string).filter(
    (key) => groups.has(key),
  );

  const otherKeys = Array.from(groups.keys()).filter(
    (key) => !registryKeys.includes(key),
  );

  const keys = [...registryKeys, ...otherKeys];
  const labels = keys.map((key) => groups.get(key) as string);

  return {
    keys,
    labels,
    headline: `Περιέχει γνωστά αλλεργιογόνα: ${labels.join(", ")}`,
    note: NOTICE_NOTE,
  };
}

/**
 * Builds the notice alone, for callers that only have names to read and
 * nothing to reclassify (legacy records rendered on the client).
 *
 * Both `candidateNames` and `declaredNames` are matched only against the 14
 * EU food groups and the 26 EU fragrance allergens — never trusted as-is —
 * so either can safely be given arbitrary ingredient/nutrient names (e.g. an
 * ordinary ingredient like "Νερό" is structurally guaranteed to be ignored).
 * They're kept as two parameters only so callers can be explicit about
 * which list a name came from.
 */
export function buildAllergenNotice(
  candidateNames: string[],
  declaredNames: string[] = [],
): AllergenNotice | null {
  const groups = new Map<string, string>();

  for (const name of candidateNames) {
    const text = normalizeForMatching(name);
    for (const group of ALLERGEN_GROUPS) {
      if (group.exclusions && matchesAny(text, group.exclusions)) continue;
      if (matchesAny(text, group.patterns)) groups.set(group.key, group.label);
    }

    const foreign = foreignAllergens(name);
    for (const group of ALLERGEN_GROUPS) {
      if (foreign.includes(group.key)) groups.set(group.key, group.label);
    }
  }

  addDeclaredAllergens(groups, declaredNames);

  return buildNotice(groups);
}

/**
 * Drops summary bullets that only repeat "contains a known allergen" — the
 * notice already says it once, in one line.
 */
export function withoutAllergenOnlyItems(items: string[]): string[] {
  return items.filter((item) => {
    if (matchAllergenGroup(item) === null) {
      return true;
    }

    return !statesAllergyOnly(item) || statesRealConcern(item);
  });
}

/**
 * Patterns that introduce a "this product does not contain X" claim, in
 * accent-stripped lowercase text (see `normalizeForMatching`). The text
 * after the marker is what gets checked against the allergen registry.
 */
const FREE_FROM_PATTERNS: RegExp[] = [
  /χωρισ\s+([a-zα-ω0-9\s]+)/,
  /δεν περιεχει\s+([a-zα-ω0-9\s]+)/,
  /απαλλαγμενο απο\s+([a-zα-ω0-9\s]+)/,
  /free of\s+([a-z0-9\s]+)/,
  /free from\s+([a-z0-9\s]+)/,
  /without\s+([a-z0-9\s]+)/,
  /(?:^|\s)([a-z]+)[\s-]free\b/,
];

/**
 * Guards against the model contradicting its own allergen detection: e.g.
 * listing "Χωρίς γλουτένη" as a highlight while also flagging wheat as a
 * declared allergen from the same ingredient list. `allergenKeys` is the
 * set already confirmed present (from `classifyAllergenFindings`'s notice),
 * so a "free of X" claim is dropped only when X is one of those groups —
 * an unrelated claim like "χωρίς ζάχαρη" (no added sugar) is untouched.
 */
export function withoutContradictedFreeFromClaims(
  items: string[],
  allergenKeys: string[],
): string[] {
  if (items.length === 0 || allergenKeys.length === 0) {
    return items;
  }

  const detected = new Set(allergenKeys);

  return items.filter((item) => {
    const normalized = normalizeForMatching(item);

    for (const pattern of FREE_FROM_PATTERNS) {
      const match = normalized.match(pattern);

      if (!match) {
        continue;
      }

      const claimed = match[1].split(/[.,;]/)[0].trim();
      const group = matchAllergenGroup(claimed);

      if (group && detected.has(group.key)) {
        return false;
      }
    }

    return true;
  });
}
