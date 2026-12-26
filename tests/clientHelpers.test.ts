import assert from "node:assert/strict";
import { test } from "node:test";
import { persistHistory } from "../src/services/historyStorage";
import { barcodeProblem } from "../src/utils/barcode";
import { searchKey } from "../src/utils/searchText";
import type { ScanHistoryItem } from "../src/types";

function scan(index: number, photoBytes = 0): ScanHistoryItem {
  return {
    id: `s${index}`,
    barcode: "5214001318360",
    status: "known",
    // Higher index = older scan.
    scannedAt: new Date(Date.UTC(2026, 0, 200 - index)).toISOString(),
    ...(photoBytes ? { productPhoto: `data:image/jpeg;base64,${"a".repeat(photoBytes)}` } : {}),
  } as ScanHistoryItem;
}

/** A localStorage stand-in that refuses anything longer than `quota`. */
function store(quota = Infinity) {
  let json = "[]";
  return {
    write(next: string) {
      if (next.length > quota) throw new Error("QuotaExceededError");
      json = next;
    },
    read: () => JSON.parse(json) as ScanHistoryItem[],
  };
}

test("real barcodes pass, a wrong digit or length is named", () => {
  for (const code of ["5214001318360", "4021354034066", "5203967702894", "96385074", "036000291452"]) {
    assert.equal(barcodeProblem(code), null, code);
  }
  assert.match(barcodeProblem("5214001318361") ?? "", /ψηφίο/);
  assert.match(barcodeProblem("52140") ?? "", /Έγραψες 5/);
});

test("a UPC-E code is not judged by the EAN-8 check digit", () => {
  assert.equal(barcodeProblem("01234565"), null);
});

test("search ignores accents, case and the final sigma", () => {
  assert.ok(searchKey("Στάμου Γάλα Κατσικίσιο").includes(searchKey("γαλα")));
  assert.ok(searchKey("ΒΙΚΟΣ").includes(searchKey("Βίκος")));
});

test("history keeps 200 scans, and photos only on the newest 20", () => {
  const s = store();
  assert.ok(persistHistory(Array.from({ length: 250 }, (_, i) => scan(i, 10)), null, s.write));
  const kept = s.read();
  assert.equal(kept.length, 200);
  assert.equal(kept.filter((item) => item.productPhoto).length, 20);
  assert.equal(kept[0].id, "s0");
});

test("a catalogue photo link is never dropped", () => {
  const s = store();
  const items = Array.from({ length: 30 }, (_, i) => ({ ...scan(i), productPhoto: "https://x/p.jpg" }));
  persistHistory(items, null, s.write);
  assert.equal(s.read().filter((item) => item.productPhoto).length, 30);
});

test("over quota, old photos go before any scan does", () => {
  const s = store(60_000);
  assert.ok(persistHistory(Array.from({ length: 30 }, (_, i) => scan(i, 9_000)), null, s.write));
  assert.equal(s.read().length, 30);
  assert.equal(s.read().filter((item) => item.productPhoto).length, 5);
});

test("the item being saved survives with its photo even if it is the oldest", () => {
  const s = store(30_000);
  assert.ok(persistHistory(Array.from({ length: 30 }, (_, i) => scan(i, 9_000)), "s29", s.write));
  assert.ok(s.read().find((item) => item.id === "s29")?.productPhoto);
});

test("reports failure when not even one scan fits", () => {
  assert.equal(persistHistory([scan(0)], "s0", store(10).write), false);
});
