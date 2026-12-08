// /.well-known/security.txt (RFC 9116): where to report a security problem.
// Served by src/app/.well-known/security.txt/route.ts; kept free of
// imports so tests/security-txt.test.ts can check it directly. Policy in
// words: SECURITY.md (and the /security page).

const DAY_MS = 24 * 60 * 60 * 1000;
const EMAIL_RE = /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/; // same rule as lib/privacy.ts

// The address if it is a plain, valid e-mail; otherwise null.
export function validContactEmail(value: string | undefined): string | null {
  const email = value?.trim();
  return email && EMAIL_RE.test(email) ? email : null;
}

export type SecurityTxtInput = {
  // NEXT_PUBLIC_CONTACT_EMAIL. Without a valid one there is no file (404):
  // we never publish a made-up address.
  contactEmail: string | undefined;
  // When this build was made (next.config.ts → FANMAP_BUILD_TIME). The
  // file expires 364 days later: RFC 9116 section 2.5.5 recommends "less
  // than a year into the future", and a site that stops being deployed
  // stops promising that someone reads the address.
  builtAt: string | undefined;
  // The site's production host without https:// (Vercel sets
  // VERCEL_PROJECT_PRODUCTION_URL on every deployment). Canonical and
  // Policy are left out when it is unknown (local builds).
  productionHost: string | undefined;
};

export function buildSecurityTxt({ contactEmail, builtAt, productionHost }: SecurityTxtInput): string | null {
  const email = validContactEmail(contactEmail);
  if (!email) return null;

  const built = builtAt ? new Date(builtAt) : new Date(NaN);
  if (Number.isNaN(built.getTime())) return null;
  const EXPIRES_AFTER_DAYS = 364;
  const expires = new Date(built.getTime() + EXPIRES_AFTER_DAYS * DAY_MS);

  const host = productionHost?.trim().replace(/^https?:\/\//, "").replace(/\/+$/, "");
  const origin = host && /^[a-z0-9.-]+(:\d+)?$/i.test(host) ? `https://${host}` : null;

  const lines = [
    `Contact: mailto:${email}`,
    // RFC 9116 asks for the ISO 8601 / RFC 3339 form, e.g. 2027-12-08T10:00:00.000Z.
    `Expires: ${expires.toISOString()}`,
    "Preferred-Languages: en, sk",
    ...(origin ? [`Canonical: ${origin}/.well-known/security.txt`, `Policy: ${origin}/security`] : []),
  ];
  return `${lines.join("\n")}\n`;
}
