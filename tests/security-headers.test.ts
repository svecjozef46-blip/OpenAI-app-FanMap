import { test } from "node:test";
import assert from "node:assert/strict";
import { buildCsp, securityHeaders } from "../src/lib/securityHeaders.ts";

// The security headers from next.config.ts (src/lib/securityHeaders.ts),
// checked without starting the app.

const SUPABASE = "https://example-project.supabase.co";

function directives(csp: string): Map<string, string[]> {
  return new Map(
    csp.split(";").map((part) => {
      const [name, ...values] = part.trim().split(/\s+/);
      return [name, values];
    })
  );
}

test("every header is present", () => {
  const keys = securityHeaders({ supabaseUrl: SUPABASE, mapEngine: "maplibre" }).map((h) => h.key);
  for (const key of ["Referrer-Policy", "X-Content-Type-Options", "X-Frame-Options", "Permissions-Policy", "Content-Security-Policy"]) {
    assert.ok(keys.includes(key), key);
  }
});

test("CSP (MapLibre, production): our site, Supabase and Turnstile only", () => {
  const csp = directives(buildCsp({ supabaseUrl: `${SUPABASE}/`, mapEngine: "maplibre" }));
  assert.deepEqual(csp.get("default-src"), ["'self'"]);
  assert.deepEqual(csp.get("script-src"), ["'self'", "'unsafe-inline'", "https://challenges.cloudflare.com"]);
  assert.deepEqual(csp.get("connect-src"), ["'self'", "blob:", SUPABASE, "https://challenges.cloudflare.com"]);
  assert.deepEqual(csp.get("frame-src"), ["https://challenges.cloudflare.com"]);
  assert.deepEqual(csp.get("object-src"), ["'none'"]);
  assert.deepEqual(csp.get("frame-ancestors"), ["'none'"]);
  assert.ok(csp.has("upgrade-insecure-requests"));
  assert.ok(![...csp.values()].flat().some((v) => v.includes("*")), "no wildcard hosts");
  assert.ok(![...csp.values()].flat().includes("'unsafe-eval'"), "no eval in production");
});

test("CSP (Mapbox): adds exactly the Mapbox hosts", () => {
  const csp = directives(buildCsp({ supabaseUrl: SUPABASE, mapEngine: "mapbox" }));
  assert.deepEqual(csp.get("connect-src"), [
    "'self'",
    "blob:",
    SUPABASE,
    "https://challenges.cloudflare.com",
    "https://api.mapbox.com",
    "https://events.mapbox.com",
  ]);
});

test("CSP: a missing or malformed Supabase URL adds nothing", () => {
  for (const supabaseUrl of [undefined, "", "not a url", "javascript:alert(1)"]) {
    const csp = directives(buildCsp({ supabaseUrl, mapEngine: "maplibre" }));
    assert.deepEqual(csp.get("connect-src"), ["'self'", "blob:", "https://challenges.cloudflare.com"], String(supabaseUrl));
  }
});

test("CSP (next dev): allows eval for React's debugging tools", () => {
  const csp = directives(buildCsp({ supabaseUrl: SUPABASE, mapEngine: "maplibre", dev: true }));
  assert.ok(csp.get("script-src")?.includes("'unsafe-eval'"));
});

test("CSP (Vercel preview): Vercel Toolbar hosts only when asked, never wildcards", () => {
  const prod = buildCsp({ supabaseUrl: SUPABASE, mapEngine: "maplibre" });
  assert.ok(!prod.includes("vercel"), "no Vercel Toolbar hosts in production");
  const csp = directives(buildCsp({ supabaseUrl: SUPABASE, mapEngine: "maplibre", previewToolbar: true }));
  assert.ok(csp.get("script-src")?.includes("https://vercel.live"));
  assert.ok(csp.get("frame-src")?.includes("https://vercel.live"));
  assert.ok(csp.get("connect-src")?.includes("wss://ws-us3.pusher.com"));
  assert.ok(![...csp.values()].flat().some((v) => v.includes("*")), "no wildcard hosts");
});
