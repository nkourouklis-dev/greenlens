/**
 * Label words in the other languages packs sold in Greece carry.
 *
 * Imported products are often photographed on their German, French, Italian,
 * Spanish, Nordic or Balkan side. The Greek/English word lists saw nothing
 * there: Walkers shortbread read in Norwegian ("hvetemel, smør, sukker") came
 * out with no wheat, no milk and "no added sugar". Missing an allergen is the
 * worst mistake this app can make, so these lists prefer a false alarm.
 *
 * All patterns run on folded text: lowercase, accents stripped.
 */
import type { AllergenKey } from "./allergens";

export function foldLabel(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/ς/g, "σ")
    .replace(/ø/g, "o")
    .replace(/æ/g, "ae")
    .replace(/œ/g, "oe")
    .replace(/ł/g, "l")
    .replace(/đ/g, "d")
    .replace(/ß/g, "ss")
    .replace(/ı/g, "i");
}

/** Plant "butters" and "milks", taken out before milk is looked for. */
const NOT_DAIRY =
  /(?:cocoa|cacao|shea|peanut|almond|cashew|hazelnut|nut|coconut)[\s-]+(?:butter|milk|cream)|(?:beurre|burro|manteca|mantequilla|manteiga|unt|boter) (?:de|di|van)? ?(?:cacao|cacau|karite|arachid\w*|cacahu\w*)|(?:lait|leche|latte|leite|nata|creme) (?:de|di) (?:coco|cocco|amande|mandorl\w*|almendra|soja|soia|avoine|avena)|βουτυρο\s+(?:κακαο|καριτε|αμυγδαλ\S*|κασιουσ|φ[ιυ]στικ\S*|φουντουκ\S*)|butternut|cream of tartar/gu;

const ALLERGENS: Record<AllergenKey, RegExp> = {
  gluten:
    /weizen|gerste|\bhafer|roggen|dinkel|\bmalz|\bble\b|froment|\borge\b|avoine|seigle|epeautre|\bmalte?\b|\btrigo\b|cebada|\bavena\b|centeno|\bgrano\b|frumento|\borzo\b|segale|\bfarro\b|\btarwe|\bhaver|\brogge|hvete|hvede|\bvete|\bbygg?\b|\bhavre|\brugmel|psenic|jecm|jecam|\bovas|\bovsen|pszen|jeczm|owsian|\bzytni|\bgrau\b|\bovaz|\bbugday|\barpa\b|пшени[цч]|ечемик|ячмен|\bовес|глутен|πλιγουρ|κουσκουσ|ντινκελ|ολυρα|\bbulgur|\bcouscous|\bkamut/u,
  milk:
    /milch|\bmolke|\brahm\b|\bsahne|\bkase|\bquark\b|\bbutter|\bcream\b|\blait\b|\bfromage|\bbeurre\b|\blatte\b|\bburro\b|\bpanna\b|\bformaggi|\bleche\b|\bmantequilla|\bqueso|\bnata\b|\bleite\b|\bmanteiga|\bqueijo|\bmelk|\bsmor\b|\bmjolk|\bmaelk|\bkaas\b|\bboter\b|\bmlek|\bmlijek|\bmaslac|\bsurutk|\bmliek|\bserwatk|\blapte\b|\bsmantan|\bzer\b|\bsut\b|\btereyag|\bpeynir|мляко|мляк|молок|(?<!\p{L})βουτυρ/u,
  eggs:
    /\bei(?:er|gelb|weiss|klar|pulver)|\bvollei|\bhuhnerei|\boeuf|\buov[ao]\b|\bhuevo|\bovos?\b|\bjaj[aec]|\bvajec|\bvejce|\baeg\b|\begg|\boua\b|\byumurta|яиц|яич/u,
  fish:
    /\bfisch|\bpoisson|\bpesc[ei]\b|\bpescado|\bpeixe|\bfisk|\bryb[aiyne]|\bpeste\b|\bbalik|\bthon\b|\blachs|\bsaumon|\batun\b|\btonno|риба|рыб/u,
  peanuts:
    /erdnus|arachide|cacahu|amendoim|\bpinda|\bjordnot|kikirik|\barasid|orzeszk\w* ziemn|alune de pamant|yerfistig|фъстъц|арахис|φ[ιυ]στικ(?!ι?α? ?αιγιν)/u,
  nuts:
    /\bmandel|haselnus|walnus|pistazi|\bamande|noisette|\bnoix\b|\bcajou|\bpistach|mandorl|nocciol|\bnoci\b|\banacard|pistacch|almendra|avellana|\bnuez|\bnueces|\bamendoa|\bavela|\bnoz\b|castanha|amandel|hazelno|walno|\bhasseln|\bvalnot|\bbadem|\blesnik|\bmigdal|orzech|\balune\b|\bnuci?\b|\bfindik|бадем|лешни|орех|fruits a coque|frutta a guscio|frutos (?:de casca|secos)|schalenfr|\bnuss|\bnuts?\b|φ[ιυ]στικι?α? ?αιγιν/u,
  sesame: /\bsesam|\bsezam|\bsusam|\bsusan\b|\bajonjoli|\bgergelim|сусам|кунжут/u,
  soybeans: /\bsoj|\bsoia\b|\bsoya|\bсоя|\bсоев/u,
  celery: /sellerie|\bceleri|\bsedano|\bapio\b|\baipo\b|\bselder|\bselleri|\bceler|\btelina|\bkereviz|целина|сельдере/u,
  mustard: /\bsenf|\bmoutarde|\bsenape|\bmostaza|\bmostarda|\bmosterd|\bsennep|\bsenap|\bslacic|\bgorusic|\bgorczyc|\bhorcic|\bmustar\b|\bhardal|горчиц|синап/u,
  lupin: /\baltramu|\btremoco|лупин/u,
  crustaceans: /krebstier|garnele|\bcrostace|\bgamber[io]|\bcamar[ao]|\bgambas?\b|\bcrevette|\bcrustac|schaaldier|\bgarnal|\brakov|\brakoobr|skaldyr|skalldyr|kraftdjur|ракообраз/u,
  molluscs: /weichtier|\bmolusc|\bmoules?\b|\bcozze|\bcalamar|\bmejill|weekdier|bloddjur|blotdyr|bloddyr|\bmekus|мекотел/u,
  sulphites: /sulfit|schwefel|\bsolfit|solforosa|sulfiet|сулфит|siarczyn|\bsiricit|(?<![\p{L}\d])[eε][\s-]?22[0-8](?!\d)/u,
};

/** The allergen groups named in a text, in any of the covered languages. */
export function foreignAllergens(text: string): AllergenKey[] {
  const folded = foldLabel(text).replace(NOT_DAIRY, " ");

  return (Object.keys(ALLERGENS) as AllergenKey[]).filter((key) =>
    ALLERGENS[key].test(folded),
  );
}

/**
 * Sugars, syrups, honey and juice concentrates. The marker of a claim ("sans
 * sucres", "zonder suiker") takes the word after it out of the count.
 */
const SUGAR =
  "zucker(?!frei|austausch)|azucar|sucres?|zuccher\\p{L}*|acucar|suiker|sukker|socker|secer|cukier|cukor|cukr|zahar|seker|sugars?|ζαχαρ|захар|сахар|sirup|syrup|sirop|sciropp|jarabe|xarope|σιροπ|honey|honig|\\bmiele?\\b|μελι(?!σσ|κ)|dextros|glucos|glukos|fructos|fruktos|maltodextrin|μαλτοδεξτριν|γλυκοζη|φρουκτοζ|concentrat|konzentrat|συμπυκνωμ|πετιμεζ|melass";
const SUGAR_WORD = new RegExp(`(?<![\\p{L}])(?:${SUGAR})`, "u");
const SUGAR_CLAIM = new RegExp(
  `(?:χ?ωρισ|no|not?|without|sans|senza|sin|zonder|ohne|sem|uten|utan|uden|fara|bez|без|free of)\\s+(?:[^\\s,.;]+\\s+){0,3}?(?:${SUGAR})\\p{L}*`,
  "gu",
);

export function namesAddedSugar(text: string): boolean {
  return SUGAR_WORD.test(foldLabel(text).replace(SUGAR_CLAIM, " "));
}

/**
 * Whether the list is in a language the ingredient rules can read. Only then
 * does "no added sugar found" mean anything.
 */
export function isReadableList(text: string): boolean {
  const letters = text.match(/\p{L}/gu)?.length ?? 0;
  const greek = text.match(/\p{Script=Greek}/gu)?.length ?? 0;

  if (letters === 0) return false;
  if (greek / letters > 0.4) return true;

  return /\b(?:ingredients|water|salt|oil|flour|milk|and|from|extract|flavou?r(?:ing)?s?|acid|powder|juice)\b/i.test(text);
}
