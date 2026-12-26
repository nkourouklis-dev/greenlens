import assert from "node:assert/strict";
import test from "node:test";
import { cleanIngredientText, extractIngredientText } from "./ingredientText";
import { splitIngredientNames } from "./deterministicAnalysis";
import { matchAllergenGroup } from "./allergens";
import { labelWarnings, separateTraces } from "./labelSafety";

// A goat and sheep milk rice pudding, photographed on 2026-12-26: a warning
// without a full stop, wrapped over two lines, then the maker's address.
const label = `Ρυζόγαλο
από αιγοπρόβειο γάλα
Συστατικά:
Γάλα αιγοπρόβειο: 72%, ζάχαρη,
ρύζι: 9%, άμυλο αραβοσίτου,
φυσική αρωματική ύλη: βανίλια.
Μπορεί να περιέχει ίχνη
από καρπούς με κέλυφος
Από 100% ελληνικό γάλα.
Παράγεται στην Ελλάδα από:
Υιοί Παράδειγμα & ΣΙΑ Ε.Ε.
26ο χλμ Λ. Μαρκοπούλου,
Μαρκόπουλο Αττικής
Προέλευση γάλακτος: Ελλάδα`;

const list = extractIngredientText(label).ingredientText ?? "";
const traces = (text: string) => labelWarnings("Ζάχαρη, νερό", ["Συστατικά: Ζάχαρη, νερό. " + text], false).notice;

test("every ingredient is listed, the address is not", () => {
  const names = splitIngredientNames(separateTraces(cleanIngredientText(list)).ingredients);
  assert.deepEqual(names, ["Γάλα αιγοπρόβειο", "ζάχαρη", "ρύζι", "άμυλο αραβοσίτου", "βανίλια"]);
});

test("milk is an ingredient and nuts are the trace", () => {
  const { notice } = labelWarnings(list, [label], false);
  assert.deepEqual(notice?.labels, ["Γαλακτοκομικά"]);
  assert.deepEqual(notice?.traceLabels, ["Ξηροί καρποί"]);
});

test("nuts are recognised in every wording a Greek label uses", () => {
  for (const wording of ["καρπούς με κέλυφος", "καρπών με κέλυφος", "ΚΑΡΠΟΥΣ ΜΕ ΚΕΛΥΦΟΣ", "ξηρούς καρπούς", "ξηρών καρπών", "καρπούς με\nκέλυφος", "κελυφωτούς καρπούς", "ακρόδρυα"]) {
    assert.deepEqual(traces("Μπορεί να περιέχει ίχνη από " + wording + ".")?.traceLabels, ["Ξηροί καρποί"], wording);
  }
});

test("a trace on a capitalised line of its own is still read", () => {
  assert.deepEqual(traces("Μπορεί να περιέχει ίχνη\nΣόγιας, Σησαμιού\nκαι Γάλακτος.")?.traceLabels?.length, 3);
});

// The 14 groups of Regulation 1169/2011, as Greek labels decline them.
const wordings: Record<string, string> = {
  gluten: "γλουτένης,σίτος,σίτου,σιτηρά,σταρένιο αλεύρι,σίκαλης,κριθή,κριθάρι,βρώμης,ντίνκελ,καμούτ,σιμιγδάλι,πλιγούρι,κουσκούς,βύνης κριθαριού,σεϊτάν",
  crustaceans: "καρκινοειδή,καρκινοειδών,γαρίδες,καβούρι,αστακός,καραβίδες,μαλακόστρακα,οστρακόδερμα",
  eggs: "αυγά,αυγών,αβγά,αβγό,αβγών,ωά,ωοσκόνη,κρόκος αυγού,ασπράδι αυγού,μαγιονέζα",
  fish: "ψάρια,ψαριών,ιχθύων,ιχθυέλαιο,τόνος,σολομός,αντσούγιες,γαύρος,σαρδέλες,μπακαλιάρος,σκουμπρί,ρέγγα",
  peanuts: "αραχίδες,αραχίδων,αράπικα φιστίκια,φιστικοβούτυρο,αραχιδέλαιο",
  soybeans: "σόγια,σόγιας,λεκιθίνη σόγιας,τόφου,σογιέλαιο",
  milk: "γάλα,γάλακτος,λακτόζη,ορός γάλακτος,τυρί,βούτυρο,καζεΐνη,γιαούρτι,μυζήθρα,φέτα ΠΟΠ,τυρί φέτα,ανθότυρος,μοτσαρέλα,παρμεζάνα,κεφίρ",
  nuts: "καρποί με κέλυφος,ξηρούς καρπούς,αμύγδαλα,φουντούκια,καρύδια,κάσιους,ανακάρδια,πεκάν,φιστίκια Αιγίνης,μακαντάμια",
  celery: "σέλινο,σέλινου,σελινόριζα",
  mustard: "μουστάρδα,σινάπι,σιναπόσπορος,σπόροι σινάπεως",
  sesame: "σουσάμι,σησάμι,σπόροι σησαμιού,σησαμέλαιο,ταχίνι",
  sulphites: "θειώδη,διοξείδιο του θείου,μεταδιθειώδες νάτριο,Ε220,E223,SO2",
  lupin: "λούπινο,λούπινου",
  molluscs: "μαλάκια,μαλακίων,μύδια,καλαμάρι,χταπόδι,σουπιά",
};

test("every EU allergen group is recognised in the words Greek labels use", () => {
  for (const [key, list] of Object.entries(wordings)) {
    for (const word of list.split(",")) assert.equal(matchAllergenGroup(word)?.key, key, word);
  }
});

test("look-alikes are not allergens", () => {
  for (const word of ["μαλακτικό", "ελαιόλαδο", "βούτυρο κακάου", "μοσχοκάρυδο", "κρόκος Κοζάνης", "αραβόσιτος", "φαγόπυρο", "αλεύρι ρυζιού", "Ανά φέτα", "φέτα λεμόνι", "φέτες μήλου", "θειικό μαγνήσιο"]) {
    assert.equal(matchAllergenGroup(word), null, word);
  }
});
