import { buildSecurityTxt } from "@/lib/securityTxt";

// RFC 9116 security contact (lib/securityTxt.ts, SECURITY.md). Everything it
// shows is fixed at build time (contact e-mail, build date, production
// domain), so the answer is the same for every request.
export function GET() {
  const body = buildSecurityTxt({
    contactEmail: process.env.NEXT_PUBLIC_CONTACT_EMAIL,
    builtAt: process.env.FANMAP_BUILD_TIME,
    productionHost: process.env.VERCEL_PROJECT_PRODUCTION_URL,
  });
  if (!body) {
    // No contact e-mail set yet (scripts/check-privacy-config.mjs warns on
    // production builds): no file rather than an invented address.
    return new Response("Not found\n", { status: 404, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  }
  return new Response(body, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=86400",
    },
  });
}
