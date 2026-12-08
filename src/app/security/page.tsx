import type { Metadata } from "next";
import Link from "next/link";
import { SiteFooter } from "@/components/SiteFooter";
import { validContactEmail } from "@/lib/securityTxt";

// Security policy for visitors and researchers: the same rules as
// SECURITY.md in the repository, linked from /.well-known/security.txt
// ("Policy:"). Keep both in step.

export const metadata: Metadata = {
  title: "Security — Global Fan Map",
  description: "How to report a security vulnerability in Global Fan Map.",
};

const UPDATED_YEAR = 2026;

export default function SecurityPage() {
  const email = validContactEmail(process.env.NEXT_PUBLIC_CONTACT_EMAIL);
  return (
    <div className="h-full overflow-y-auto">
      <header className="border-b border-line">
        <div className="mx-auto flex max-w-3xl items-center px-5 py-4 text-sm">
          <Link href="/" className="font-medium text-fg hover:text-accent">
            ← Global Fan Map
          </Link>
        </div>
      </header>
      <main lang="en" className="mx-auto max-w-3xl px-5 py-10 md:py-14">
        <h1 className="font-display text-[clamp(1.8rem,5vw,2.75rem)] uppercase leading-none">Security</h1>
        <div className="privacy-text mt-10 space-y-4">
          <h2>Reporting a vulnerability</h2>
          <p>
            If you think you have found a security problem in this site, please tell us privately
            {email ? (
              <>
                {" "}
                at <a href={`mailto:${email}`}>{email}</a>
              </>
            ) : (
              " (the contact address will be published here before launch)"
            )}
            , rather than in public. The address is also in{" "}
            <a href="/.well-known/security.txt">/.well-known/security.txt</a>.
          </p>
          <p>
            Please include what you found, the page or address it affects, and the steps to reproduce it. We
            answer within 5 working days. There is no bug bounty.
          </p>
          <h2>In scope</h2>
          <p>
            This website and its own server code: the pages, the voting and map APIs under /api, and the admin area.
            Not in scope: the services we use (Vercel, Supabase, Cloudflare), denial-of-service tests, spam and social
            engineering. Please don&apos;t access, change or delete other people&apos;s data, and stop and tell us if
            you reach any.
          </p>
        </div>
      </main>
      <SiteFooter year={UPDATED_YEAR} />
    </div>
  );
}
