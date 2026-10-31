import type { ReactNode } from "react";
import Link from "next/link";
import { HighwaterMark } from "@/components/brand/HighwaterMark";
import { HIGHWATER_BRAND } from "@/domain/brand/highwater";
import {
  HIGHWATER_PRIVACY_REQUEST_PATH,
  getVerifiedPrivacyContactUrl,
  getVerifiedSupportContactUrl,
} from "@/lib/highwaterLegalConfig";

export function HighwaterLegalShell({
  title,
  version,
  effectiveLabel,
  draftBanner,
  children,
}: {
  title: string;
  version: string;
  effectiveLabel: string;
  draftBanner?: boolean;
  children: ReactNode;
}) {
  const privacyContact = getVerifiedPrivacyContactUrl();
  const supportContact = getVerifiedSupportContactUrl();

  return (
    <div className="min-h-screen bg-[var(--altus-section)] text-[var(--altus-text)]">
      <header className="border-b border-[var(--altus-border)] bg-[var(--altus-white)]">
        <div className="mx-auto flex max-w-[var(--altus-max)] items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <Link
            href="/assessment/retirement"
            className="flex items-center gap-3 no-underline"
          >
            <HighwaterMark className="h-8 w-8" />
            <div>
              <p className="text-sm font-bold tracking-tight text-[var(--altus-text)]">
                {HIGHWATER_BRAND.name}
              </p>
              <p className="text-xs text-[var(--altus-text-secondary)]">
                {HIGHWATER_BRAND.positioning}
              </p>
            </div>
          </Link>
          <nav
            aria-label="Legal"
            className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm font-semibold text-[var(--altus-blue)]"
          >
            <Link href="/privacy-policy" className="hover:underline">
              Privacy
            </Link>
            <Link href="/terms" className="hover:underline">
              Terms
            </Link>
            <Link href={HIGHWATER_PRIVACY_REQUEST_PATH} className="hover:underline">
              Privacy request
            </Link>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 py-10 sm:px-6 sm:py-14">
        {draftBanner ? (
          <p
            role="status"
            className="mb-6 rounded-[var(--altus-radius)] border border-amber-300 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-950"
          >
            DRAFT / LEGAL REVIEW REQUIRED — This document is not approved customer
            policy and is shown for internal review only.
          </p>
        ) : null}

        <h1 className="font-[family-name:var(--font-display)] text-3xl font-bold tracking-tight text-[var(--altus-text)] sm:text-4xl">
          {title}
        </h1>
        <p className="mt-3 text-sm text-[var(--altus-text-secondary)]">
          Version <span className="font-mono">{version}</span>
          <span className="mx-2">·</span>
          {effectiveLabel}
        </p>

        <div className="mt-8 space-y-8 text-[15px] leading-relaxed text-[var(--altus-text)]">
          {children}
        </div>

        <aside className="mt-12 rounded-[var(--altus-radius)] border border-[var(--altus-border)] bg-[var(--altus-white)] p-5 text-sm text-[var(--altus-text-secondary)]">
          <h2 className="text-base font-bold text-[var(--altus-text)]">Contact</h2>
          <ul className="mt-3 space-y-2">
            <li>
              Privacy requests:{" "}
              <Link
                href={HIGHWATER_PRIVACY_REQUEST_PATH}
                className="font-semibold text-[var(--altus-blue)] hover:underline"
              >
                Submit a privacy request
              </Link>
            </li>
            {privacyContact ? (
              <li>
                Configured privacy channel:{" "}
                <a
                  href={privacyContact}
                  className="font-semibold text-[var(--altus-blue)] hover:underline"
                >
                  {privacyContact}
                </a>
              </li>
            ) : (
              <li>
                No separate privacy inbox URL is configured. Use the in-product
                request form.
              </li>
            )}
            {supportContact ? (
              <li>
                Support:{" "}
                <a
                  href={supportContact}
                  className="font-semibold text-[var(--altus-blue)] hover:underline"
                >
                  {supportContact}
                </a>
              </li>
            ) : null}
          </ul>
        </aside>
      </main>
    </div>
  );
}
