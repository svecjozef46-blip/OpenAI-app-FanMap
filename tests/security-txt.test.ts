import { test } from "node:test";
import assert from "node:assert/strict";
import { buildSecurityTxt } from "../src/lib/securityTxt.ts";

// /.well-known/security.txt (RFC 9116), built by src/lib/securityTxt.ts.
// No app or database needed.

const BASE = { contactEmail: "security@example.com", builtAt: "2026-12-08T10:00:00.000Z", productionHost: "fanmap.example" };

function fields(text: string): Map<string, string> {
  return new Map(text.trim().split("\n").map((line) => [line.slice(0, line.indexOf(":")), line.slice(line.indexOf(":") + 1).trim()]));
}

test("contains Contact, Expires (build + 364 days, under a year per RFC 9116), languages, Canonical and Policy", () => {
  const text = buildSecurityTxt(BASE);
  assert.ok(text);
  const f = fields(text);
  assert.equal(f.get("Contact"), "mailto:security@example.com");
  assert.equal(f.get("Expires"), "2027-12-07T10:00:00.000Z");
  assert.equal(f.get("Preferred-Languages"), "en, sk");
  assert.equal(f.get("Canonical"), "https://fanmap.example/.well-known/security.txt");
  assert.equal(f.get("Policy"), "https://fanmap.example/security");
  assert.ok(text.endsWith("\n"));
});

test("no e-mail, or a malformed one: no file (the route answers 404)", () => {
  for (const contactEmail of [undefined, "", "   ", "not-an-email", 'x@y.z" onclick="1', "a b@c.d"]) {
    assert.equal(buildSecurityTxt({ ...BASE, contactEmail }), null, String(contactEmail));
  }
});

test("no build time: no file (an Expires date can't be made up)", () => {
  assert.equal(buildSecurityTxt({ ...BASE, builtAt: undefined }), null);
  assert.equal(buildSecurityTxt({ ...BASE, builtAt: "yesterday" }), null);
});

test("unknown or odd production host: Canonical and Policy are left out", () => {
  for (const productionHost of [undefined, "", "evil.example/path?x", "a b"]) {
    const f = fields(buildSecurityTxt({ ...BASE, productionHost })!);
    assert.equal(f.has("Canonical"), false, String(productionHost));
    assert.equal(f.has("Policy"), false, String(productionHost));
  }
  // A host given with a scheme or trailing slash is normalised.
  assert.equal(fields(buildSecurityTxt({ ...BASE, productionHost: "https://fanmap.example/" })!).get("Policy"), "https://fanmap.example/security");
});
