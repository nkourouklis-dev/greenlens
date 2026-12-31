import assert from "node:assert/strict";
import test from "node:test";
import worker from "./index";
import { reviewState } from "../src/utils/reviewState";
import { isPlainWaterLabel } from "./plainWater";

// How Greek water labels actually print their analysis.
const LABELS = {
  unitInHeading:
    "ΘΕΩΝΗ ΦΥΣΙΚΟ ΜΕΤΑΛΛΙΚΟ ΝΕΡΟ\nΧημική ανάλυση (mg/l)\nΑσβέστιο 80\nΜαγνήσιο 5\nΝάτριο 3\nΚάλιο 0,5\npH 7,6",
  ionsWithCharges:
    "ΘΕΩΝΗ\nΧημική σύσταση mg/L\nCa++ 80\nMg++ 5\nNa+ 3\nHCO3- 250\nSO4-- 10",
  twoColumns: "ΘΕΩΝΗ\nΧΗΜΙΚΗ ΑΝΑΛΥΣΗ mg/l\nCa++\nMg++\nNa+\nHCO3-\n80\n5\n3\n250",
  unitPerRow: "ΧΗΜΙΚΗ ΑΝΑΛΥΣΗ\nCa 80 mg/l\nMg 5 mg/l\nNa 3 mg/l",
};

function env() {
  const db = {
    prepare(sql: string) {
      const statement = {
        bind: () => statement,
        first: async () => null,
        all: async () => ({
          results: sql.includes("ik.penalty_points")
            ? [{ alias: "unused", normalized_name: "unused", rule_severity: "caution", penalty_points: 1 }]
            : [],
        }),
        raw: async () => [],
        run: async () => ({ success: true }),
      };
      return statement;
    },
    batch: async () => [],
  };

  return {
    DB: db,
    SCAN_LIMIT: { limit: async () => ({ success: true }) },
    AI: { run: async () => { throw new Error("a water needs no model"); } },
    PHOTOS: {},
  };
}

async function analyse(text: string, extra?: string[]) {
  const response = await worker.fetch(
    new Request("https://api.test/api/analysis/run", {
      method: "POST",
      headers: { Origin: "https://greenlens.stoaops.com" },
      body: JSON.stringify({
        productId: "p1",
        barcode: "5200000000000",
        productType: "unknown",
        confirmedIngredientText: text,
        normalizedIngredients: [],
        ocrConfidence: 0.9,
        additionalLabelTexts: extra,
      }),
    }),
    env() as never,
    { waitUntil() {} } as never,
  );

  return (await response.json()) as {
    contentCategory: string;
    score: { score: number | null; nutritionEvaluation?: unknown };
  };
}

for (const [name, text] of Object.entries(LABELS)) {
  test(`water label (${name}) can be continued and gets a grade`, async () => {
    const review = reviewState({ text, confidence: 0.9, categoryOverride: undefined, isMerge: false });

    assert.equal(review.canContinue, true);
    assert.equal(review.suggestedCategory, "chemical_composition");

    for (const extra of [undefined, ["ΘΕΩΝΗ 1,5 L"]]) {
      const result = await analyse(text, extra);

      assert.equal(result.contentCategory, "ingredients");
      assert.ok((result.score.score ?? 0) > 65);
      assert.ok(result.score.nutritionEvaluation, "stored result must stay readable");
    }
  });
}

test("a front label or a pet food composition is not a water analysis", () => {
  assert.equal(isPlainWaterLabel("ΘΕΩΝΗ ΦΥΣΙΚΟ ΜΕΤΑΛΛΙΚΟ ΝΕΡΟ 1,5 L"), false);
  assert.equal(
    isPlainWaterLabel("Χημική σύσταση: πρωτεΐνη 30%, ασβέστιο 1,2%, νάτριο 0,3%, κάλιο 0,6%"),
    false,
  );
});
