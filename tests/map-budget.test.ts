import { test } from "node:test";
import assert from "node:assert/strict";
import { mapBudgetBypass, mapEngineFromEnv } from "../src/lib/mapBudgetPolicy.ts";

// The monthly map budget applies to Mapbox only (src/lib/mapBudgetPolicy.ts).
// The API routes (/api/map-load, /api/votes) ask mapBudgetBypass() first and
// only touch the database when it returns null. No database, no app needed.

test("the engine is read like next.config.ts: MapLibre unless 'mapbox' is asked for", () => {
  assert.equal(mapEngineFromEnv(undefined), "maplibre");
  assert.equal(mapEngineFromEnv(""), "maplibre");
  assert.equal(mapEngineFromEnv("maplibre"), "maplibre");
  assert.equal(mapEngineFromEnv("Mapbox"), "maplibre", "only the exact value switches to Mapbox");
  assert.equal(mapEngineFromEnv("mapbox"), "mapbox");
});

test("MapLibre: no budget — fixed 'not paused' answer, nothing to count or check", () => {
  assert.deepEqual(mapBudgetBypass("maplibre"), { paused: false, resetsOn: null });
});

test("Mapbox: the budget applies — the caller must count and check (49,000 limit)", () => {
  assert.equal(mapBudgetBypass("mapbox"), null);
});

test("the bypass answer is a fresh object each time (callers can't change the shared one)", () => {
  const a = mapBudgetBypass("maplibre");
  const b = mapBudgetBypass("maplibre");
  assert.notEqual(a, b);
});
