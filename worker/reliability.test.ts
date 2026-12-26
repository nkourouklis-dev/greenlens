import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import worker from "./index";
import { reserveCall } from "./usage";
import { labelWarnings, invalidResultReason } from "./labelSafety";
import { loadScoringRules, productRules } from "./ingredientRules";
import { detectLabelClaims } from "./labelClaims";
import { insertProductPhoto, hasProductPhoto } from "./productPhotos";

test("precautionary clauses remain separate even across multiple sentences", () => {
  const text = "Αλεύρι σίτου, αλάτι. Μπορεί να περιέχει ίχνη γάλακτος. May contain soy.";
  const { notice } = labelWarnings(text, [text], false);
  assert.deepEqual(notice?.keys, ["gluten"]);
  assert.deepEqual(notice?.cereals, ["σιτάρι"]);
  assert.deepEqual(notice?.traceLabels, ["Γαλακτοκομικά", "Σόγια"]);
  assert.deepEqual(labelWarnings("Aqua, Linalool", [], true).notice?.labels, ["Linalool"]);
});

test("negated claims do not count as positives", () => {
  for (const text of ["not gluten free", "Δεν είναι χωρίς γλουτένη", "non-gluten-free"]) {
    assert.equal(detectLabelClaims([text]).noGluten, false);
  }
  assert.equal(detectLabelClaims(["not vegan"]).vegan, false);
  assert.equal(detectLabelClaims(["not preservative-free"]).noPreservatives, false);
});

test("legacy scores must respect scope, category and maximum", () => {
  for (const title of ["Μασώμενα δισκία", "Dettol Πανάκια καθαρισμού", "Conditioner"]) {
    assert.ok(invalidResultReason("ingredients", "food", title, 70, true));
  }
  assert.ok(invalidResultReason("ingredients", "unknown", "test", 90, false));
  assert.ok(invalidResultReason("ingredients", "food", "test", 96, true));
  assert.ok(invalidResultReason("nutrition", "unknown", "test", 93, true));
  assert.ok(invalidResultReason("chemical_composition", "unknown", "test", 60, false));
  assert.equal(invalidResultReason("ingredients", "food", "test", 95, true), null);
  assert.equal(invalidResultReason("ingredients", "cosmetic", "conditioner", 100, false), null);
  assert.equal(productRules([{ rule: { ruleGroup: "salt" } }] as never, "cosmetic").length, 0);
});

test("missing and empty rule sets both fail closed", async () => {
  await assert.rejects(loadScoringRules({ prepare() { throw new Error("offline"); } } as never));
  await assert.rejects(loadScoringRules({ prepare: () => ({ all: async () => ({ results: [] }) }) } as never));
});

function fixture() {
  const sql = new DatabaseSync(":memory:");
  for (const path of readdirSync("migrations").filter(p => p.endsWith(".sql")).sort()) {
    sql.exec(readFileSync("migrations/" + path, "utf8"));
  }
  const DB = {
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
  const env = { DB, ADMIN_PASSWORD: "fixture", SCAN_LIMIT: { limit: async () => ({ success: true }) } };
  const call = (path: string, data?: unknown, admin = false) => worker.fetch(
    new Request("https://local.test/api/" + path, {
      method: data ? "POST" : "GET",
      headers: { "Content-Type": "application/json", ...(admin ? { "X-Admin-Password": "fixture" } : {}) },
      body: data ? JSON.stringify(data) : undefined,
    }), env as never, { waitUntil() {} } as never);
  return { sql, db: DB as never, call, env };
}

const barcode = "5214001318360";

test("daily AI calls share slots and monthly OCR slots reset separately", async t => {
  const { sql, db } = fixture();
  t.after(() => sql.close());
  const limits = { workersAiDaily: 1, azureOcrMonthly: 1 };
  const day = new Date("2026-03-30T00:00Z");
  const next = new Date("2026-03-31T00:00Z");
  const attempts = await Promise.allSettled(Array.from({ length: 10 }, (_, i) =>
    reserveCall(db, i % 2 ? "workers_ai_vision" : "workers_ai_text", limits, day)));
  assert.equal(attempts.filter(a => a.status === "fulfilled").length, 1);
  await reserveCall(db, "workers_ai_vision", limits, next);
  await reserveCall(db, "azure_ocr", limits, day);
  await assert.rejects(reserveCall(db, "azure_ocr", limits, next));
  await reserveCall(db, "azure_ocr", limits, new Date("2026-04-01T00:00Z"));
});

test("reported issues are deduplicated and only editors can see or resolve them", async t => {
  const { sql, call, env } = fixture();
  t.after(() => sql.close());
  const data = { barcode, reason: "allergen", score: 76, version: "2026.12.1", ignored: "private" };
  assert.equal((await call("report", { ...data, reason: "invalid" })).status, 400);
  assert.equal((await call("report", data)).status, 200);
  assert.equal((await call("report", data)).status, 200);
  assert.equal((await call("admin/reports")).status, 401);
  assert.equal((await call("admin/reports", { id: 1 })).status, 401);
  const { reports } = await (await call("admin/reports", undefined, true)).json();
  assert.equal(reports.length, 1);
  assert.equal(reports[0].reason, "allergen");
  assert.equal(reports[0].version, "2026.12.1");
  assert.equal(reports[0].ignored, undefined);
  assert.equal((await call("admin/reports", { id: reports[0].id }, true)).status, 200);
  assert.equal(sql.prepare("SELECT count(*) n FROM product_reports").get()?.n, 0);
  env.SCAN_LIMIT.limit = async () => ({ success: false });
  assert.equal((await call("report", data)).status, 429);
});

test("a catalogue lookup filters stored OCR, protects photos and distinguishes errors from misses", async t => {
  const { sql, call, db } = fixture();
  t.after(() => sql.close());
  const path = "product/cache/" + barcode;
  assert.deepEqual(await (await call(path)).json(), { found: false });
  const result = { sourceText: "Αλεύρι σίτου", labelTexts: ["private"], score: { score: 100 }, productType: "food" };
  sql.prepare("INSERT INTO products(barcode,category,analysis_result,status) VALUES (?, 'ingredients', ?, 'verified')").run(barcode, JSON.stringify(result));
  await insertProductPhoto(db, { barcode, photoType: "front", uploadedBy: "user_scan", r2Key: "user" });
  assert.equal(await hasProductPhoto(db, barcode), false);
  const snapshot = await (await call(path + "?refresh=1")).json();
  assert.equal(snapshot.reviewed, false);
  assert.equal(snapshot.photoUrl, null);
  assert.equal(snapshot.result.sourceText, undefined);
  assert.equal(snapshot.result.labelTexts, undefined);
  assert.equal(snapshot.result.score.score, null);
  assert.deepEqual(snapshot.result.allergenNotice.keys, ["gluten"]);
  assert.equal(sql.prepare("SELECT scan_count FROM products").get()?.scan_count, 1);
  await insertProductPhoto(db, { barcode, photoType: "front", uploadedBy: "admin_capture", r2Key: "admin" });
  assert.equal(await hasProductPhoto(db, barcode), true);
  assert.equal((await call("product/rescore/" + barcode, {})).status, 404);
  assert.ok((await loadScoringRules(db)).aliases.length > 0);
  sql.exec("DROP TABLE products");
  assert.equal((await call(path)).status, 503);
});

test("an admin recompute repairs type, allergens and wording without a model", async t => {
  const { sql, call } = fixture();
  t.after(() => sql.close());
  const stored = {
    contentCategory: "ingredients", productType: "unknown", copySource: "auto",
    sourceText: "Hvetemel, smør 32% (melk), sukker, salt.",
    executiveSummary: { overallVerdict: "Βαθμολογείται με 100 λόγω εξαιρετικής ποιότητας", highlights: ["Υποστηρίζει τη νοητική επίδοση"], watchOutFor: [] },
    score: { score: 100 },
  };
  sql.prepare("INSERT INTO products(barcode,product_name,category,analysis_result,status) VALUES (?, 'Shortbread', 'ingredients', ?, 'verified')")
    .run(barcode, JSON.stringify(stored));
  sql.prepare("INSERT INTO openfoodfacts_cache VALUES (?, 99, '{}', 0, 0)").run("0");
  const original = globalThis.fetch;
  globalThis.fetch = async () => { throw new Error("offline"); };
  t.after(() => { globalThis.fetch = original; });
  assert.equal((await call("admin/products/" + barcode + "/rescore", {}, true)).status, 200);
  const { result, reviewed } = await (await call("product/cache/" + barcode + "?refresh=1")).json();
  assert.equal(result.productType, "food");
  assert.deepEqual(result.allergenNotice.keys, ["gluten", "milk"]);
  assert.ok(result.score.score <= 65);
  assert.ok(!JSON.stringify(result.executiveSummary).includes("νοητική"));
  assert.match(result.executiveSummary.overallVerdict, new RegExp(`${result.score.score}/100`));
  assert.equal(reviewed, false);
  assert.equal(sql.prepare("SELECT status FROM products WHERE barcode = ?").get(barcode)?.status, "verified");
});
