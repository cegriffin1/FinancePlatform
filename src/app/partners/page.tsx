import Link from "next/link";

export default function PartnersIndexPage() {
  return (
    <div className="mx-auto max-w-[820px] px-5 py-14">
      <h1 className="text-3xl font-semibold tracking-tight">Partners</h1>
      <p className="mt-3 text-sm leading-relaxed text-[var(--hw-muted,#5B6F82)]">
        Highwater Capital collaborates with licensed professional organizations.
        Partner pages keep the service provider clearly identified.
      </p>
      <ul className="mt-8 space-y-3">
        <li>
          <Link
            href="/partners/rhp-insurance"
            className="text-base font-semibold text-[var(--hw-navy,#0B3A5B)] underline-offset-2 hover:underline"
          >
            RHP Insurance
          </Link>
          <p className="text-sm text-[var(--hw-muted,#5B6F82)]">
            Florida life insurance, retirement income, and annuity education.
          </p>
        </li>
      </ul>
    </div>
  );
}
