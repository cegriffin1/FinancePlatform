"use client";

import Link from "next/link";
import { useEffect, useId, useState } from "react";
import { Menu, X } from "lucide-react";
import { HighwaterLogo } from "@/components/brand/HighwaterLogo";
import { hwLinkButtonClass } from "@/components/highwater/ui/HwButton";
import {
  HIGHWATER_BRAND,
  HIGHWATER_PUBLIC_DISCLAIMER,
} from "@/domain/brand/highwater";
import { CLIENT_LOGIN_URL } from "@/lib/brand/siteMode";
import { isRetirementAssessmentPubliclyEnabled } from "@/lib/retirementIntakeConfig";

const NAV = [
  { href: "/", label: "Home" },
  { href: "/retirement", label: "Retirement Planning" },
  { href: "/annuities", label: "Annuities" },
  { href: "/resources/retirement-income", label: "Retirement Income" },
  { href: "/resources", label: "Educational Resources" },
  { href: "/about", label: "About Highwater" },
] as const;

/**
 * Highwater Capital consumer acquisition chrome.
 * Styles are scoped under `.hw-public` so private CRM styling is unaffected.
 */
export function HighwaterPublicShell({
  children,
}: {
  children: React.ReactNode;
}) {
  const loginUrl = CLIENT_LOGIN_URL();
  const intakeOpen = isRetirementAssessmentPubliclyEnabled();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuId = useId();

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [menuOpen]);

  const assessmentCta = intakeOpen ? (
    <Link
      href="/#retirement-assessment"
      className={hwLinkButtonClass("primary") + " !min-h-10 px-4 text-xs"}
      onClick={() => setMenuOpen(false)}
    >
      Free Retirement Assessment
    </Link>
  ) : (
    <Link
      href="/resources"
      className={hwLinkButtonClass("primary") + " !min-h-10 px-4 text-xs"}
      onClick={() => setMenuOpen(false)}
    >
      Educational Resources
    </Link>
  );

  return (
    <div className="hw-public min-h-screen text-[var(--hw-ink)]">
      <header className="sticky top-0 z-40 border-b border-[var(--hw-border)]/70 bg-[color-mix(in_srgb,var(--hw-ivory)_88%,white)]/95 backdrop-blur-md transition-shadow duration-300">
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
            className="hidden items-center gap-5 text-sm font-medium xl:flex"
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
            {assessmentCta}
            <a
              href={loginUrl}
              className={hwLinkButtonClass("secondary") + " !min-h-10 px-4 text-xs"}
            >
              Agent Login
            </a>
          </nav>
          <div className="flex items-center gap-2 xl:hidden">
            <div className="hidden sm:block">{assessmentCta}</div>
            <button
              type="button"
              className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[var(--hw-border)] bg-white text-[var(--hw-navy)]"
              aria-expanded={menuOpen}
              aria-controls={menuId}
              aria-label={menuOpen ? "Close menu" : "Open menu"}
              onClick={() => setMenuOpen((v) => !v)}
            >
              {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>
        {menuOpen ? (
          <nav
            id={menuId}
            className="border-t border-[var(--hw-border)]/60 px-5 py-4 xl:hidden"
            aria-label="Mobile"
          >
            <ul className="space-y-3 text-sm font-semibold text-[var(--hw-navy)]">
              {NAV.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className="block py-1"
                    onClick={() => setMenuOpen(false)}
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
              <li className="pt-2 sm:hidden">{assessmentCta}</li>
              <li>
                <a href={loginUrl} className="block py-1 text-[var(--hw-slate)]">
                  Agent Login
                </a>
              </li>
            </ul>
          </nav>
        ) : null}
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
                  Retirement Planning
                </Link>
              </li>
              <li>
                <Link href="/annuities" className="hover:text-white">
                  Annuities
                </Link>
              </li>
              <li>
                <Link
                  href="/resources/retirement-income"
                  className="hover:text-white"
                >
                  Retirement Income
                </Link>
              </li>
              <li>
                <Link href="/life-insurance" className="hover:text-white">
                  Life Insurance Education
                </Link>
              </li>
            </ul>
          </div>
          <div>
            <p className="hw-label text-[var(--hw-champagne)]">Learn</p>
            <ul className="mt-4 space-y-2.5 text-sm text-[color-mix(in_srgb,var(--hw-ivory)_85%,transparent)]">
              <li>
                <Link href="/resources" className="hover:text-white">
                  Resource Center
                </Link>
              </li>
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
              {intakeOpen ? (
                <li>
                  <Link href="/#retirement-assessment" className="hover:text-white">
                    Free Assessment
                  </Link>
                </li>
              ) : null}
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
