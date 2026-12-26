import { buildAllergenNotice, matchFragranceAllergen, type AllergenNotice } from "./allergens";
import { detectLabelClaims } from "./labelClaims";

// Keep precautionary statements separate before splitting the list into names.
// JS word boundaries do not work for Greek letters.
const traceMarker = /(?:μπορε[ίι]|ενδ[έε]χεται|πιθαν[όο]ν)\s+να\s+περι[έε]χει|(?:περι[έε]χει\s+)?[ίι]χνη|\bmay\s+(?:also\s+)?contain\b|\btraces?\s+(?:of|de)\b|\bpeut\s+contenir\b/iu;

export function separateTraces(text: string) {
  const traces: string[] = [];
  let ingredients = "";
  let rest = text;
  for (let match; (match = traceMarker.exec(rest));) {
    ingredients += rest.slice(0, match.index) + " ";
    rest = rest.slice(match.index + match[0].length);
    const end = rest.search(/[.!?]|\n\s*(?:ingredients|συστατικ[άα]|nutrition|διατροφ)/iu);
    traces.push(end < 0 ? rest : rest.slice(0, end));
    rest = end < 0 ? "" : rest.slice(end);
  }
  return { ingredients: (ingredients + rest).trim(), traces: traces.join(", ") };
}

// Name the cereal only where the ingredient list identifies it explicitly.
function cerealLabels(text: string) {
  const folded = text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
  const grains: [RegExp, string][] = [
    [/(?:σιτου|σιταρ|σταρι|\bwheat\b|\btriticum\b|\bdurum\b)/u, "σιτάρι"],
    [/(?:βρωμη|\boats?\b)/u, "βρώμη"],
    [/(?:κριθαρ|\bbarley\b)/u, "κριθάρι"],
    [/(?:σικαλ|\brye\b)/u, "σίκαλη"],
  ];
  return grains.filter(([pattern]) => pattern.test(folded)).map(([,label]) => label);
}

function names(text: string) {
  return text.split(/[,;·•.()[\]\n/]|\s+(?:και|and|or|ή)\s+/iu);
}

export function labelWarnings(ingredientText: string, labelTexts: string[], cosmetic: boolean) {
  const claims = detectLabelClaims([ingredientText, ...labelTexts]);
  // A claim on the front is not itself an ingredient.
  const list = separateTraces(ingredientText).ingredients
    .replace(/χωρ[ίι]ς\s+(?:γλουτ[έε]νη|λακτ[όο]ζη)|(?:gluten|lactose)[- ]?free|(?:free (?:of|from)|without) (?:gluten|lactose)/giu, "");
  const declarations = cosmetic ? [] : labelTexts.flatMap(text =>
    [...separateTraces(text).ingredients.matchAll(/(?:^|[\s.;])(?:περι[έε]χει|αλλεργιογ[όο]να|contains|allergens)\s*:?\s+([^.!?\n]+)/giu)]
      .flatMap(match => names(match[1])));
  const entries = [...names(list), ...declarations];
  const fragrance = cosmetic
    ? entries.map(matchFragranceAllergen).filter((s): s is string => !!s)
    : [];
  const main = buildAllergenNotice(cosmetic ? [] : entries, fragrance);
  const traces = cosmetic ? null : buildAllergenNotice([ingredientText, ...labelTexts].flatMap(t => names(separateTraces(t).traces)));
  const conflict = claims.noGluten && !!(main?.keys.includes("gluten") || traces?.keys.includes("gluten"));
  if (conflict) claims.noGluten = false;
  if (main?.keys.some(k => k === "milk" || k === "eggs")) claims.vegan = false;
  const notice: AllergenNotice | null = main || traces ? {
    ...(main ?? { keys: [], labels: [], headline: "", note: "" }),
    traceLabels: traces?.labels ?? [],
    cereals: main?.keys.includes("gluten") ? cerealLabels(entries.join(" ")) : [],
    conflict,
  } : null;
  return { claims, notice };
}

// A cleaned legacy list can be shorter than the original. Retain separately
// declared groups unless the label specifically places them in a trace clause.
export function reconcileWarnings(current: AllergenNotice | null, previous: AllergenNotice | null | undefined) {
  if (!previous || !Array.isArray(previous.labels) || !Array.isArray(previous.keys)) return current;
  if (!current) return previous;
  const keys = [...current.keys];
  const labels = [...current.labels];
  const traceLabels = [...new Set([...(current.traceLabels ?? []), ...(previous.traceLabels ?? [])])];
  for (const [i, key] of previous.keys.entries()) {
    const label = previous.labels[i];
    if (typeof label !== "string" || keys.includes(key) || traceLabels.includes(label)) continue;
    keys.push(key);
    labels.push(label);
  }
  return { ...current, keys, labels, traceLabels, conflict: !!(current.conflict || previous.conflict),
    headline: labels.length ? "Ενδείξεις αλλεργιογόνων · " + labels.join(", ") : "" };
}

export const unsupportedMessage = "Η ετικέτα δεν αντιστοιχεί με βεβαιότητα σε τρόφιμο ή καλλυντικό. Δεν δίνουμε βαθμό χωρίς επιβεβαίωση.";
export const chemicalMessage = "Η χημική ανάλυση δεν βαθμολογείται. Για τρόφιμο ή καλλυντικό φωτογράφισε τη λίστα συστατικών.";

export function outsideScope(text: string): boolean {
  const folded = text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
  return /(?:μασωμεν\p{L}*\s+δισκι|δισκια\s+\d|φαρμακευτικο προιον|συμπληρωμα διατροφησ?|απορρυπαντικ|πανακια καθαρισμου|καθαριστικο (?:γενικησ?|επιφανει|πολλαπλων)|εντομοαπωθητικ|βιοκτονο|\b(?:detergent|dishwashing|insect repellent|laundry|cleaning wipes|chewable tablets?|medicinal product|dietary supplement|food supplement)\b)/u.test(folded);
}

export function invalidResultReason(category: string, type: string, title: string, value: number | null, nutrition: boolean) {
  if (category === "chemical_composition") return chemicalMessage;
  if (outsideScope(title)) return unsupportedMessage;
  if (category === "ingredients" && type === "food" && /\b(?:conditioner|shampoo|shower gel)\b/i.test(title)) return unsupportedMessage;
  if (category === "ingredients" && type === "unknown" && !nutrition) return unsupportedMessage;
  if (value !== null && (!Number.isInteger(value) || value < 0 || value > 100 || (category === "nutrition" && value > 92) ||
      (category === "ingredients" && type !== "cosmetic" && value > 95))) {
    return "Η αποθηκευμένη βαθμολογία χρειάζεται επανέλεγχο με τη σημερινή μέθοδο.";
  }
  return null;
}
