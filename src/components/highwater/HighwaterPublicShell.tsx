import Link from "next/link";
import { HighwaterLogo } from "@/components/brand/HighwaterLogo";
import { hwLinkButtonClass } from "@/components/highwater/ui/HwButton";
import {
  HIGHWATER_BRAND,
  HIGHWATER_PUBLIC_DISCLAIMER,
} from "@/domain/brand/highwater";
import { CLIENT_LOGIN_URL } from "@/lib/brand/siteMode";

/** Restored from production commit 3be6e7d — labels, order, destinations. */
const NAV = [
  { href: "/", label: "Home" },
  { href: "/retirement", label: "Retirement" },
  { href: "/annuities", label: "Annuities" },
  { href: "/life-insurance", label: "Life Insurance" },
  { href: "/resources", label: "Resources" },
] as const;

/**
 * Highwater Capital consumer acquisition chrome.
 * Navigation restored from 3be6e7d; footer keeps premium educational structure.
 * Styles are scoped under `.hw-public`.
 */
export function HighwaterPublicShell({
  children,
}: {
  children: React.ReactNode;
}) {
  const loginUrl = CLIENT_LOGIN_URL();
  return (
    <div className="hw-public min-h-screen text-[var(--hw-ink)]">
      <header className="sticky top-0 z-40 border-b border-[var(--hw-border)]/70 bg-[color-mix(in_srgb,var(--hw-ivory)_88%,white)]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1180px] items-center justify-between gap-4 px-5 py-3.5 md:py-4">
          <Link href="/" className="shrink-0" aria-label={HIGHWATER_BRAND.name}>
            <span className="hidden sm:inline-flex">
              <HighwaterLogo variant="nav" priority />
            </span>
            <span className="inline-flex sm:hidden">
              <HighwaterLogo variant="nav-mobile" priority />
            </span>
          </Link>
          <nav
            className="hidden items-center gap-6 text-sm font-medium lg:flex"
            aria-label="Primary"
          >
            {NAV.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="text-[var(--hw-slate)] transition hover:text-[var(--hw-navy)]"
              >
                {item.label}
              </Link>
            ))}
            <a
              href={loginUrl}
              className={hwLinkButtonClass("secondary") + " !min-h-10 px-4 text-xs"}
            >
              Agent Login
            </a>
          </nav>
          <a
            href={loginUrl}
            className={
              hwLinkButtonClass("secondary") + " !min-h-10 px-3.5 text-xs lg:hidden"
            }
          >
            Agent Login
          </a>
        </div>
        <nav
          className="flex gap-4 overflow-x-auto border-t border-[var(--hw-border)]/60 px-5 py-2.5 text-xs font-semibold tracking-wide text-[var(--hw-slate)] lg:hidden"
          aria-label="Mobile"
        >
          {NAV.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="whitespace-nowrap hover:text-[var(--hw-navy)]"
            >
              {item.label}
            </Link>
          ))}
        </nav>
      </header>
      <main>{children}</main>
      <footer className="mt-20 border-t border-[var(--hw-border)]/40 bg-[var(--hw-navy)] text-[var(--hw-ivory)]">
        <div className="mx-auto grid max-w-[1180px] gap-10 px-5 py-14 md:grid-cols-[1.5fr_1fr_1fr_1fr]">
          <div>
            <HighwaterLogo
              variant="footer"
              className="h-auto w-auto max-h-16 max-w-[220px]"
            />
            <p className="mt-5 max-w-md text-sm leading-relaxed text-[color-mix(in_srgb,var(--hw-ivory)_82%,transparent)]">
              {HIGHWATER_BRAND.description}
            </p>
          </div>
          <div>
            <p className="hw-label text-[var(--hw-champagne)]">Planning</p>
            <ul className="mt-4 space-y-2.5 text-sm text-[color-mix(in_srgb,var(--hw-ivory)_85%,transparent)]">
              <li>
                <Link href="/retirement" className="hover:text-white">
                  Retirement
                </Link>
              </li>
              <li>
                <Link href="/annuities" className="hover:text-white">
                  Annuities
                </Link>
              </li>
              <li>
                <Link href="/life-insurance" className="hover:text-white">
                  Life Insurance
                </Link>
              </li>
              <li>
                <Link href="/resources" className="hover:text-white">
                  Resources
                </Link>
              </li>
            </ul>
          </div>
          <div>
            <p className="hw-label text-[var(--hw-champagne)]">Learn</p>
            <ul className="mt-4 space-y-2.5 text-sm text-[color-mix(in_srgb,var(--hw-ivory)_85%,transparent)]">
              <li>
                <Link href="/about" className="hover:text-white">
                  About Highwater
                </Link>
              </li>
              <li>
                <Link href="/contact" className="hover:text-white">
                  Contact
                </Link>
              </li>
              <li>
                <Link href="/#retirement-quiz" className="hover:text-white">
                  Free Assessment
                </Link>
              </li>
            </ul>
          </div>
          <div>
            <p className="hw-label text-[var(--hw-champagne)]">Legal</p>
            <ul className="mt-4 space-y-2.5 text-sm text-[color-mix(in_srgb,var(--hw-ivory)_85%,transparent)]">
              <li>
                <Link href="/privacy-policy" className="hover:text-white">
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link href="/terms" className="hover:text-white">
                  Terms of Service
                </Link>
              </li>
              <li>
                <a href={loginUrl} className="hover:text-white">
                  Agent Login
                </a>
              </li>
            </ul>
          </div>
        </div>
        <div className="border-t border-white/10 px-5 py-5">
          <p className="mx-auto max-w-[1180px] text-xs leading-relaxed text-[color-mix(in_srgb,var(--hw-ivory)_68%,transparent)]">
            {HIGHWATER_PUBLIC_DISCLAIMER}
          </p>
          <p className="mx-auto mt-3 max-w-[1180px] text-xs text-[color-mix(in_srgb,var(--hw-ivory)_55%,transparent)]">
            © {new Date().getFullYear()} {HIGHWATER_BRAND.name}. Educational
            content only — not a guarantee of coverage, income, or results.
          </p>
        </div>
      </footer>
    </div>
  );
}
