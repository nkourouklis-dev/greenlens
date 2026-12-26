import assert from "node:assert/strict";
import test from "node:test";
import { isAllowedOrigin } from "./cors";

test("allows production Pages origin", () => assert.equal(isAllowedOrigin("https://greenlens.pages.dev"), true));
test("allows a GreenLens preview origin", () => assert.equal(isAllowedOrigin("https://83a6ed83.greenlens.pages.dev"), true));
test("allows the stoaops.com custom domain", () => assert.equal(isAllowedOrigin("https://greenlens.stoaops.com"), true));
test("rejects other stoaops.com subdomains", () => assert.equal(isAllowedOrigin("https://other.stoaops.com"), false));
test("rejects unrelated Pages projects", () => assert.equal(isAllowedOrigin("https://other-project.pages.dev"), false));
test("rejects malformed origins", () => assert.equal(isAllowedOrigin("not-an-origin"), false));
test("allows the two store apps and nothing around them", () => {
  assert.equal(isAllowedOrigin("capacitor://localhost"), true);
  assert.equal(isAllowedOrigin("https://localhost"), true);
  for (const origin of ["http://localhost", "https://localhost:8443", "https://app.localhost", "capacitor://other", "ionic://localhost", "file://", "null", "*"]) {
    assert.equal(isAllowedOrigin(origin), false, origin);
  }
});
