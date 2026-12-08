// Security headers sent with every page and API answer (next.config.ts →
// headers()). Built here, free of imports, so tests/security-headers.test.ts
// can check them without starting the app. Reasoning: docs/decisions-log.md
// 2026-12-08.

// Hosts the browser talks to besides our own site.
const TURNSTILE = "https://challenges.cloudflare.com"; // human check before voting (lib/turnstile.ts)
// Mapbox GL JS (only when NEXT_PUBLIC_MAP_ENGINE=mapbox): styles, tiles and
// fonts come from api.mapbox.com, usage events go to events.mapbox.com.
// REVIEW: not checked on a running Mapbox build (preview runs MapLibre).
const MAPBOX = ["https://api.mapbox.com", "https://events.mapbox.com"];

export type CspOptions = {
  // NEXT_PUBLIC_SUPABASE_URL: the browser reads match results straight from
  // Supabase (lib/useMatchResults.ts, lib/supabase/client.ts).
  supabaseUrl?: string;
  mapEngine: "mapbox" | "maplibre";
  // `next dev` needs eval() for React's debugging tools; production never does.
  dev?: boolean;
};

// Only the origin (scheme + host + port) of a URL; nothing for a value that
// isn't an absolute http(s) URL, so a typo can't widen the policy.
function originOf(url: string | undefined): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" || parsed.protocol === "http:" ? parsed.origin : null;
  } catch {
    return null;
  }
}

export function buildCsp({ supabaseUrl, mapEngine, dev = false }: CspOptions): string {
  const supabase = originOf(supabaseUrl);
  const connect = [
    "'self'",
    // blob: — MapLibre's worker fetches the country shapes from a blob: URL
    // our own code makes from public/data (lib/mapEngineMaplibre.ts,
    // loadCountryData). Found by the browser check on 2026-12-08.
    "blob:",
    ...(supabase ? [supabase] : []),
    TURNSTILE,
    ...(mapEngine === "mapbox" ? MAPBOX : []),
  ];
  const directives: Array<[string, string[]]> = [
    ["default-src", ["'self'"]],
    // 'unsafe-inline': Next.js puts small inline scripts into every page
    // (hydration data). The alternative, a nonce, needs every page rendered
    // per request, which would switch off the static shells and CDN caching
    // this site relies on (node_modules/next/dist/docs/app/guides/
    // content-security-policy.md, "Static vs Dynamic Rendering with CSP").
    ["script-src", ["'self'", "'unsafe-inline'", ...(dev ? ["'unsafe-eval'"] : []), TURNSTILE]],
    ["style-src", ["'self'", "'unsafe-inline'"]],
    ["img-src", ["'self'", "data:", "blob:"]],
    ["font-src", ["'self'"]],
    ["connect-src", connect],
    ["frame-src", [TURNSTILE]],
    // The map libraries run their drawing work in a Web Worker made from a blob: URL.
    ["worker-src", ["'self'", "blob:"]],
    ["child-src", ["blob:"]],
    ["object-src", ["'none'"]],
    ["base-uri", ["'self'"]],
    ["form-action", ["'self'"]],
    ["frame-ancestors", ["'none'"]],
  ];
  return [...directives.map(([name, values]) => `${name} ${values.join(" ")}`), "upgrade-insecure-requests"].join("; ");
}

export function securityHeaders(options: CspOptions): Array<{ key: string; value: string }> {
  return [
    // Privacy (docs/privacy.md): another site we link to learns only our
    // domain, never the page or match a visitor came from.
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    { key: "X-Content-Type-Options", value: "nosniff" },
    // No one may show the site inside a frame (clickjacking on the vote
    // buttons). frame-ancestors in the CSP says the same for newer browsers.
    { key: "X-Frame-Options", value: "DENY" },
    { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()" },
    { key: "Content-Security-Policy", value: buildCsp(options) },
  ];
}
