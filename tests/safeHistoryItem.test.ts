import test from "node:test";
import assert from "node:assert/strict";
import { safeHistoryItem } from "../src/services/safeHistoryItem";
import type { ScanHistoryItem } from "../src/types";

test("offline records cannot display an impossible score or lose traces", () => {
  const old = {
    analysis: {
      confirmedIngredientText: "Αλεύρι σίτου. May contain milk.",
      contentCategory: "ingredients", productType: "food", score: { score: 100 },
    },
  } as ScanHistoryItem;
  const result = safeHistoryItem(old);
  assert.equal(result.analysis?.score?.score, null);
  assert.deepEqual(result.analysis?.allergenNotice?.keys, ["gluten"]);
  assert.deepEqual(result.analysis?.allergenNotice?.traceLabels, ["Γαλακτοκομικά"]);
  assert.equal(old.analysis?.score?.score, 100);
});
