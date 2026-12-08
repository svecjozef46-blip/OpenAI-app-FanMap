// Whether the monthly map budget (lib/mapBudgetServer.ts) applies at all.
//
// The budget exists because Mapbox bills every map start above 50,000 a
// month. MapLibre (the default engine) costs nothing per start, so with
// MapLibre the budget must not count anything and must never pause voting:
// otherwise anyone calling POST /api/map-load 49,000 times could pause
// voting until the end of the month for a map that isn't even billed.
//
// Kept free of imports (no "@/" aliases, no Next.js, no database) so the
// decision can be tested directly with Node's test runner
// (tests/map-budget.test.ts).

export type MapEngineName = "mapbox" | "maplibre";
export type MapBudgetStatus = { paused: boolean; resetsOn: string | null };

// MapLibre unless "mapbox" is asked for — the same rule as next.config.ts,
// which inlines NEXT_PUBLIC_MAP_ENGINE into every build (server and browser).
export function mapEngineFromEnv(value: string | undefined): MapEngineName {
  return value === "mapbox" ? "mapbox" : "maplibre";
}

// The engine this build uses. process.env.NEXT_PUBLIC_MAP_ENGINE is written
// out in full so Next.js can replace it with the build-time value.
export const BUILD_MAP_ENGINE: MapEngineName = mapEngineFromEnv(process.env.NEXT_PUBLIC_MAP_ENGINE);

// The fixed answer for engines without a budget: never paused, no reset date.
export const NO_BUDGET: MapBudgetStatus = Object.freeze({ paused: false, resetsOn: null });

// Returns the fixed "not paused" answer when the budget doesn't apply
// (MapLibre): the caller must then neither count, nor rate-limit, nor ask
// the database. Returns null when it does apply (Mapbox): the caller checks
// and counts as before (49,000 limit).
export function mapBudgetBypass(engine: MapEngineName): MapBudgetStatus | null {
  return engine === "mapbox" ? null : { ...NO_BUDGET };
}
