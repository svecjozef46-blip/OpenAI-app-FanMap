import type { NextConfig } from "next";
import { securityHeaders } from "./src/lib/securityHeaders";

// Map engine (src/lib/mapEngine.ts): MapLibre unless "mapbox" is asked for.
// Set here so the value is always inlined into the build, even when the
// variable is missing, and the unused engine is dropped from the bundle.
const mapEngine = process.env.NEXT_PUBLIC_MAP_ENGINE === "mapbox" ? "mapbox" : "maplibre";

const nextConfig: NextConfig = {
  // FANMAP_BUILD_TIME: when this build was made; /.well-known/security.txt
  // expires 364 days later (src/lib/securityTxt.ts).
  env: { NEXT_PUBLIC_MAP_ENGINE: mapEngine, FANMAP_BUILD_TIME: new Date().toISOString() },
  async headers() {
    // Map data and label glyphs (public/data, public/fonts) carry a hash of
    // their content in the name (scripts/build-countries.mjs), so a browser
    // may keep them for a year: a visitor downloads them once, not on every
    // page or visit.
    const immutable = [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }];
    return [
      // Security headers on every answer (src/lib/securityHeaders.ts):
      // Referrer-Policy (privacy, docs/privacy.md), nosniff, no framing,
      // Permissions-Policy and the Content-Security-Policy.
      {
        source: "/:path*",
        headers: securityHeaders({
          supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL,
          mapEngine,
          dev: process.env.NODE_ENV === "development",
          // Vercel sets VERCEL_ENV at build time; the Toolbar hosts are
          // allowed on preview deployments only.
          previewToolbar: process.env.VERCEL_ENV === "preview",
        }),
      },
      { source: "/data/:path*", headers: immutable },
      // Glyphs keep the default type: measured on Vercel, .pbf as
      // application/octet-stream is sent compressed (40 KB), as
      // application/x-protobuf it is not (74 KB).
      { source: "/fonts/:path*", headers: immutable },
    ];
  },
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
