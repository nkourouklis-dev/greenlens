import { buildAllergenNotice, isFoodAllergenKey, matchFragranceAllergen, type AllergenNotice } from "./allergens";
import { detectLabelClaims } from "./labelClaims";

// Keep precautionary statements separate before splitting the list into names.
// JS word boundaries do not work for Greek letters.
// "Made in a place that also handles nuts" says the same thing in other words.
const traceMarker = /(?:μπορε[ίι]|ενδ[έε]χεται|πιθαν[όο]ν)\s+να\s+περι[έε]χ(?:ει|ονται|εται)|(?:περι[έε]χει\s+)?[ίι]χνη|(?:παρ[άα]γεται|παρασκευ[άα]ζεται|συσκευ[άα]ζεται)\s+σε\s+(?:χ[ώω]ρο|εγκατ[άα]σταση|εγκαταστ[άα]σεις|εργοστ[άα]σιο|μον[άα]δα)|\bmay\s+(?:also\s+)?contain\b|\btraces?\s+(?:of|de)\b|\b(?:made|produced|packed|manufactured)\s+(?:in|on)\s+(?:a|an|equipment)\b|\bpeut\s+contenir\b|\bpu[òo]\s+contenere\b|\bpuede\s+contener\b|\bpode\s+conter\b|\bpoate\s+con[țt]ine\b|\bmo[žz]e\s+(?:da\s+)?sadr[žz]\p{L}*|може\s+да\s+съдържа|\bkann\b(?=[^.]{0,120}\benthalten\b)|\bkan\b(?=[^.]{0,120}\b(?:bevatten|inneholde|indeholde|inneh[åa]lla)\b)/iu;

// Where a warning without a full stop ends: the next line opens another
// statement of the label ("Από 100% ελληνικό γάλα", "Παράγεται στην Ελλάδα").
const statementEnd = /[.!?]|\n\s*(?:ingredients|συστατικ[άα]|nutrition|διατροφ|(?:απ[όο]|με)\s+\d+\s*%|παρ[άα]γεται|παρασκευ[άα]ζεται|συσκευ[άα]ζεται|προ[έε]λευση|διατηρε[ίι]ται|φυλ[άα]σσεται|καθαρ[όο]\s+β[άα]ρος|μ[ίι]α\s+μερ[ίι]δα|χωρ[ίι]ς\s|produced|storage|store\s|net\s+w)/iu;

export function separateTraces(text: string) {
  const traces: string[] = [];
  let ingredients = "";
  let rest = text;
  for (let match; (match = traceMarker.exec(rest));) {
    ingredients += rest.slice(0, match.index) + " ";
    rest = rest.slice(match.index + match[0].length);
    const end = rest.search(statementEnd);
    traces.push(end < 0 ? rest : rest.slice(0, end));
    rest = end < 0 ? "" : rest.slice(end);
  }
  return { ingredients: (ingredients + rest).trim(), traces: traces.join(", ") };
}

// Name the cereal only where the ingredient list identifies it explicitly.
function cerealLabels(text: string) {
  const folded = text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
  const grains: [RegExp, string][] = [
    [/(?:σιτου|σιταρ|σταρι|σιμιγδαλι|πλιγουρι|\bwheat\b|\btriticum\b|\bdurum\b|\bweizen|\bble\b|\bfroment\b|\btrigo\b|\bgrano\b)/u, "σιτάρι"],
    [/(?:βρωμη|\boats?\b|\bhafer|\bavoine\b|\bavena\b)/u, "βρώμη"],
    [/(?:κριθαρ|\bbarley\b|\bgerste|\borge\b|\borzo\b|\bcebada\b)/u, "κριθάρι"],
    [/(?:σικαλ|\brye\b|\broggen|\bseigle\b|\bsegale\b|\bcenteno\b)/u, "σίκαλη"],
    [/(?:ντινκελ|ολυρα|\bspelt\b|\bdinkel)/u, "ντίνκελ"],
  ];
  return grains.filter(([pattern]) => pattern.test(folded)).map(([,label]) => label);
}

// Read line by line and also with the lines joined: a name can wrap
// ("καρπούς με / κέλυφος"), and a list can use lines instead of commas.
function names(text: string) {
  const separators = /[,;·•.()[\]\n/]|\s+(?:και|and|or|ή)\s+/iu;
  return [...text.split(separators), ...(text.includes("\n") ? text.replace(/\s+/g, " ").split(separators) : [])];
}

export function labelWarnings(ingredientText: string, labelTexts: string[], cosmetic: boolean) {
  const claims = detectLabelClaims([ingredientText, ...labelTexts]);
  // A claim on the front is not itself an ingredient.
  const list = separateTraces(ingredientText).ingredients
    .replace(/χωρ[ίι]ς\s+(?:γλουτ[έε]νη|λακτ[όο]ζη)|(?:gluten|lactose)[- ]?free|(?:free (?:of|from)|without) (?:gluten|lactose)/giu, "")
    // "Brew with no milk, sans lait": a serving tip, not an ingredient.
    .replace(/(?<!\p{L})(?:χωρ[ίι]ς|no|without|sans|senza|zonder|ohne)\s+\p{L}+/giu, " ");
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
// A cosmetic's older notice could name food groups ("milk" in a shampoo): they
// mean nothing there and are left out.
export function reconcileWarnings(current: AllergenNotice | null, previous: AllergenNotice | null | undefined, cosmetic = false) {
  if (!previous || !Array.isArray(previous.labels) || !Array.isArray(previous.keys)) return current;
  if (cosmetic) {
    const { keys, labels } = previous;
    const kept = keys.flatMap((key, i) => isFoodAllergenKey(key) || typeof labels[i] !== "string" ? [] : [i]);
    if (kept.length === 0) return current;
    previous = { ...previous, traceLabels: [], keys: kept.map(i => keys[i]), labels: kept.map(i => labels[i]) };
  }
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
  return /(?:μασωμεν\p{L}*\s+δισκι|δισκια\s+\d|φαρμακευτικο προιον|συμπληρωμα διατροφησ?|απορρυπαντικ|(?:επιφανειοδραστικ|τασιενεργ)\p{L}*|απολυμαντικ\p{L}* παραγοντ|αναπνεετε (?:το )?(?:αερολυμα|σπρει)|απο στοματος χρηση|πανακια (?:καθαρισμου|επιφανει)|καθαριστικο (?:γενικησ?|επιφανει|πολλαπλων|φακων)|εντομοαπωθητικ|βιοκτονο|δεν εχει θεσπισθει σηπ|\b(?:detergent|anionic surfactants?|poison cent(?:er|re)|live bacterial strains?|multi[- ]strain|dishwashing|insect repellent|laundry|lens cleaner|cleaning wipes|chewable tablets?|medicinal product|dietary supplement|food supplement)\b)/u.test(folded);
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
