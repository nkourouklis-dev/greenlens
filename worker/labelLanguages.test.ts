import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import { labelWarnings, outsideScope, reconcileWarnings } from "./labelSafety";
import { isReadableList, namesAddedSugar } from "./labelLanguages";
import { addedSugarFrom } from "./foodScore";
import { resolveProductType } from "./productType";
import { interpretIngredients } from "./ingredientPipeline";
import { buildDeterministicNutrition } from "./nutritionFindings";
import type { NutritionEvidence } from "./nutritionFacts";
import { cleanIngredientText } from "./ingredientText";
import { separateTraces } from "./labelSafety";

const keysOf = (text: string) => {
  const { notice } = labelWarnings(text, [text], false);
  return { main: [...(notice?.keys ?? [])].sort(), traces: notice?.traceLabels ?? [] };
};

test("allergens are found whatever language the pack was read in", () => {
  const cases: Array<[string, string[]]> = [
    ["Hvetemel (hvetemel, kalsiumkarbonat, jern), smør 32% (melk), sukker, salt.", ["gluten", "milk"]],
    ["MILCHSCHOKOLADE (Zucker, Kakaobutter, MAGERMILCHPULVER, Emulgator (SOJALECITHIN)), WEIZENMEHL, HASELNÜSSE", ["gluten", "milk", "nuts", "soybeans"]],
    ["Farine de blé, sucre, beurre, œufs, amandes", ["eggs", "gluten", "milk", "nuts"]],
    ["Harina de trigo, leche desnatada en polvo, huevo, almendras", ["eggs", "gluten", "milk", "nuts"]],
    ["Krupica durum pšenice, voda", ["gluten"]],
    ["Farina di grano tenero, burro, uova, nocciole", ["eggs", "gluten", "milk", "nuts"]],
    ["Пшенично брашно, захар, мляко, яйца", ["eggs", "gluten", "milk"]],
    ["Χουρμάδες, φιστικοβούτυρο (100% Φιστίκια)", ["peanuts"]],
  ];
  for (const [text, expected] of cases) {
    assert.deepEqual(keysOf(text).main, expected, text);
  }
  assert.deepEqual(keysOf("Sugar, cocoa butter, cocoa mass").main, []);
  assert.deepEqual(keysOf("Ζάχαρη, βούτυρο κακάο").main, []);
});

test("a foreign precautionary sentence is a trace, not an ingredient", () => {
  for (const text of [
    "Krupica durum pšenice, voda. Može da sadrži tragove soje i slačice.",
    "WEIZENMEHL, Wasser. Kann Soja und Senf enthalten.",
    "Harina de trigo, agua. Puede contener soja y mostaza.",
    "Αλεύρι σίτου, νερό. Παράγεται σε χώρο που επεξεργάζεται σόγια και μουστάρδα.",
  ]) {
    const { main, traces } = keysOf(text);
    assert.deepEqual(main, ["gluten"], text);
    assert.deepEqual([...traces].sort(), ["Μουστάρδα", "Σόγια"], text);
  }
});

test("sugar is recognised in other languages and a claim is not an ingredient", () => {
  for (const text of ["Agua carbonatada, azúcar", "Zucker, Palmöl", "hvetemel, sukker", "Juice from concentrate"]) {
    assert.equal(namesAddedSugar(text), true, text);
  }
  for (const text of ["Χωρίς προσθήκη ζάχαρης. Χουρμάδες", "sans sucres, eau", "zonder suiker"]) {
    assert.equal(namesAddedSugar(text), false, text);
  }
  assert.equal(addedSugarFrom([], "Zucker, Milch"), true);
  // A language the rules cannot read is "not known", never "none".
  assert.equal(isReadableList("Vehnäjauho, vesi, suola"), false);
  assert.equal(addedSugarFrom([{ rule: { ruleGroup: null } }] as never, "Vehnäjauho, vesi, suola"), null);
});

test("the product type uses the table and the title before giving up", () => {
  assert.equal(resolveProductType("Agua carbonatada, azúcar, colorante"), "food");
  assert.equal(resolveProductType("Παράγεται από 100% νωπή τομάτα"), "food");
  assert.equal(resolveProductType("lodine, calcium", { hasNutrition: true }), "food");
  assert.equal(resolveProductType("Από το 1928", { title: "Αναμνηστικό" }), "unknown");
  assert.equal(resolveProductType("Από το 1928", { title: "Μέλι θυμαρίσιο" }), "food");
  assert.equal(resolveProductType("Sanex Intimate Care, su formula sin jabón"), "unknown");
});

test("cleaners, disinfectants and supplements are out of scope", () => {
  for (const text of [
    "15-30% Ανιονικές επιφανειοδραστικές ουσίες, Ένζυμα",
    "5% Μη ιονικά τασιενεργά, Άρωμα, Limonene",
    "Απολυμαντικοί παράγοντες (18,7g αιθανόλη)",
    "Από στόματος χρήση. Μασήστε το πλήρως",
  ]) assert.equal(outsideScope(text), true, text);
  for (const text of ["Aqua, Sodium Laureth Sulfate, Parfum", "Αλεύρι σίτου, νερό, αλάτι"]) {
    assert.equal(outsideScope(text), false, text);
  }
});

test("a cosmetic never carries over food allergens from an older notice", () => {
  const old = { keys: ["milk", "linalool"], labels: ["Γαλακτοκομικά", "Linalool"], headline: "", note: "" };
  assert.deepEqual(reconcileWarnings(null, old, true)?.labels, ["Linalool"]);
  assert.equal(reconcileWarnings(null, { ...old, keys: ["milk"], labels: ["Γαλακτοκομικά"] }, true), null);
  assert.deepEqual(reconcileWarnings(null, old)?.keys, ["milk", "linalool"]);
});

test("nutrition rows come from the figures alone", () => {
  const evidence: NutritionEvidence = {
    source: "label", categoryTags: [],
    facts: { energyKj: 2226, fat: 28, saturates: 18.9, carbohydrate: 60, sugars: 16.2, fibre: 1, protein: 5, salt: 0.2, fruitVegLegumesPct: null, isBeverage: false, abv: null },
  };
  const result = buildDeterministicNutrition(evidence, "", 1);
  assert.deepEqual(result.attentionItems, ["Λιπαρά: 28 g ανά 100 g", "Κορεσμένα λιπαρά: 18,9 g ανά 100 g"]);
  assert.deepEqual(result.positives, ["Αλάτι: χαμηλή τιμή"]);
  assert.equal(buildDeterministicNutrition(null, "", 1).nutritionFindings.length, 0);
});

function catalogue() {
  const sql = new DatabaseSync(":memory:");
  for (const path of readdirSync("migrations").filter((p) => p.endsWith(".sql")).sort()) {
    sql.exec(readFileSync("migrations/" + path, "utf8"));
  }
  return {
    prepare(query: string) {
      const statement = sql.prepare(query);
      let params: SQLInputValue[] = [];
      return {
        bind(...values: SQLInputValue[]) { params = values; return this; },
        async first() { return statement.get(...params) ?? null; },
        async all() { return { results: statement.all(...params) }; },
        async run() { return statement.run(...params); },
      };
    },
  };
}

const interpret = (text: string, productType: "food" | "cosmetic") =>
  interpretIngredients(catalogue() as never, {
    scoredText: cleanIngredientText(separateTraces(text).ingredients),
    findingsText: text, labelTexts: [text], productType,
    ocrConfidence: 1, extractionConfidence: 1, nutrition: null, alcohol: null, notices: [],
  });

test("the same list scores the same in another language", async () => {
  const greek = await interpret("Ζάχαρη, φοινικέλαιο, αλεύρι σίτου", "food");
  const german = await interpret("Zucker, Palmöl, Weizenmehl", "food");
  assert.equal(german.score.score, greek.score.score);
  assert.deepEqual(german.allergenNotice?.keys, ["gluten"]);
  assert.ok(!german.executiveSummary.highlights.some((line) => /ζάχαρη|parabens/.test(line)));
});

test("skin remarks stay with cosmetics and dietary ones with food", async () => {
  const food = await interpret("Αλεύρι σίτου, νερό, άρωμα", "food");
  assert.ok(!food.executiveSummary.watchOutFor.some((line) => /δέρματος/.test(line)));
  const soap = await interpret("Aqua, Sorbitol, Sodium Chloride, Glycerin, Parfum", "cosmetic");
  assert.ok(!soap.executiveSummary.watchOutFor.some((line) => /[Κκ]αθαρτική/.test(line)));
  assert.ok(soap.executiveSummary.highlights.includes("Δεν εντοπίστηκαν parabens"));
});
