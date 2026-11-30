import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Coming soon",
  description: "This assessment is not publicly available yet.",
  robots: { index: false, follow: false },
};

/**
 * Controlled public surface while retirement intake is not enabled.
 * Tenant-neutral copy — used for Highwater and subscriber /c/ rewrites.
 * No assessment controls, contact fields, or consent capture.
 */
export default function AssessmentUnavailablePage() {
  return (
    <main className="min-h-screen bg-[linear-gradient(180deg,#0b1f33_0%,#12324f_45%,#0b1f33_100%)] text-white">
      <div className="mx-auto flex min-h-screen max-w-2xl flex-col justify-center px-6 py-16">
        <p className="text-[11px] font-semibold tracking-[0.22em] text-white/70">
          HIGHWATER CAPITAL
        </p>
        <h1 className="mt-5 text-4xl font-semibold tracking-tight md:text-5xl">
          Coming soon
        </h1>
        <p className="mt-5 max-w-xl text-base leading-relaxed text-white/85 md:text-lg">
          This assessment is not publicly available yet. No information is being
          collected on this page. Meanwhile, explore our educational resources
          anytime.
        </p>
        <p className="mt-8">
          <Link
            href="/resources"
            className="inline-flex min-h-12 items-center justify-center rounded-full bg-white px-5 text-sm font-semibold text-[#0b1626]"
          >
            Explore Educational Resources
          </Link>
        </p>
      </div>
    </main>
  );
}
