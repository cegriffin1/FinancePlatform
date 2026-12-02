"use client";

import Link from "next/link";
import { useId, useState } from "react";
import { Scale } from "lucide-react";
import { HwIcon, type HwIconName } from "@/components/highwater/ui/HwIcon";
import { isRetirementAssessmentPubliclyEnabled } from "@/lib/retirementIntakeConfig";

type Priority = {
  id: string;
  title: string;
  icon: HwIconName | "balance";
  summary: string;
  detail: string;
  resources: Array<{ href: string; label: string }>;
};

const PRIORITIES: Priority[] = [
  {
    id: "growth",
    title: "Growth",
    icon: "inflation",
    summary: "Explore educational approaches to growing retirement savings over time.",
    detail:
      "Growth-oriented education covers how savings may participate in market-linked returns, the role of time horizon, and why volatility and fees matter. This is general education — not a recommendation to invest in any product.",
    resources: [
      { href: "/resources/retirement-planning", label: "Retirement planning" },
      { href: "/annuities", label: "Annuities overview" },
    ],
  },
  {
    id: "income",
    title: "Retirement Income",
    icon: "retirementIncome",
    summary:
      "Learn about different ways people prepare for income throughout retirement.",
    detail:
      "Income education explores Social Security timing, portfolio withdrawals, and insurance-based income concepts — including tradeoffs such as liquidity and inflation. Outcomes are never guaranteed.",
    resources: [
      { href: "/resources/retirement-income", label: "Retirement income" },
      { href: "/retirement", label: "Retirement planning" },
    ],
  },
  {
    id: "protect",
    title: "Financial Protection",
    icon: "principalProtection",
    summary:
      "Understand financial risk, market uncertainty and approaches to protecting savings.",
    detail:
      "Protection education focuses on downside risk, principal considerations, and how people think about uncertainty — without presenting any strategy as suitable for your situation.",
    resources: [
      { href: "/resources/annuities", label: "Annuity education" },
      { href: "/resources/life-insurance", label: "Life insurance basics" },
    ],
  },
  {
    id: "balance",
    title: "Income and Protection",
    icon: "balance",
    summary:
      "Explore the balance between retirement income needs and financial protection.",
    detail:
      "Many people weigh income needs alongside a desire for stability. Educational materials explain how these priorities can interact — and why there is rarely a single perfect answer.",
    resources: [
      { href: "/resources/retirement-income", label: "Income concepts" },
      { href: "/resources/retirement-planning", label: "Planning guides" },
    ],
  },
  {
    id: "legacy",
    title: "Legacy Planning",
    icon: "legacyPlanning",
    summary:
      "Learn about preparing for the people and priorities that matter most to you.",
    detail:
      "Legacy education covers how people think about heirs, charitable goals, and life insurance concepts that may support family priorities. Individual advice requires a qualified professional.",
    resources: [
      { href: "/resources/legacy-planning", label: "Legacy planning" },
      { href: "/life-insurance", label: "Life insurance education" },
    ],
  },
];

function PriorityIcon({ name }: { name: Priority["icon"] }) {
  if (name === "balance") {
    return (
      <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl border border-[var(--hw-border)] bg-[color-mix(in_srgb,var(--hw-champagne)_32%,white)]">
        <Scale
          className="h-5 w-5 stroke-[1.75] text-[var(--hw-gold-accessible)]"
          aria-hidden
        />
      </span>
    );
  }
  return <HwIcon name={name} well />;
}

export function HighwaterPriorities() {
  const [openId, setOpenId] = useState<string | null>(null);
  const baseId = useId();
  const intakeOpen = isRetirementAssessmentPubliclyEnabled();

  return (
    <section
      className="border-b border-[var(--hw-border)]/60 bg-[color-mix(in_srgb,var(--hw-ivory)_40%,white)]"
      aria-labelledby={`${baseId}-heading`}
    >
      <div className="mx-auto max-w-[1180px] px-5 py-16 md:py-20">
      <p className="hw-label">Priorities</p>
      <h2
        id={`${baseId}-heading`}
        className="mt-3 max-w-3xl text-3xl text-[var(--hw-navy)] md:text-4xl"
      >
        What matters most to you?
      </h2>
      <p className="mt-4 max-w-2xl text-base leading-relaxed text-[var(--hw-slate)] md:text-lg">
        Everyone&apos;s retirement journey is different. Explore the priorities
        that matter most to your financial future.
      </p>

      <div className="mt-10 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {PRIORITIES.map((item) => {
          const expanded = openId === item.id;
          const panelId = `${baseId}-${item.id}-panel`;
          return (
            <article
              key={item.id}
              className="group rounded-2xl border border-[var(--hw-border)] bg-white/90 p-6 shadow-[var(--hw-shadow)] transition duration-300 hover:-translate-y-0.5 hover:border-[var(--hw-gold)]/45 hover:shadow-[var(--hw-shadow-lg)]"
            >
              <PriorityIcon name={item.icon} />
              <h3 className="mt-5 text-xl text-[var(--hw-navy)]">{item.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-[var(--hw-slate)]">
                {item.summary}
              </p>
              <button
                type="button"
                className="mt-4 text-sm font-semibold text-[var(--hw-gold-accessible)] underline-offset-2 hover:underline"
                aria-expanded={expanded}
                aria-controls={panelId}
                onClick={() => setOpenId(expanded ? null : item.id)}
              >
                {expanded ? "Hide details" : "Learn more"}
              </button>
              <div
                id={panelId}
                hidden={!expanded}
                className="mt-4 border-t border-[var(--hw-border)]/70 pt-4"
              >
                <p className="text-sm leading-relaxed text-[var(--hw-slate)]">
                  {item.detail}
                </p>
                <ul className="mt-3 space-y-1.5 text-sm">
                  {item.resources.map((r) => (
                    <li key={r.href}>
                      <Link
                        href={r.href}
                        className="font-semibold text-[var(--hw-navy)] underline-offset-2 hover:underline"
                      >
                        {r.label}
                      </Link>
                    </li>
                  ))}
                </ul>
                {intakeOpen ? (
                  <a
                    href="#retirement-quiz"
                    className="mt-4 inline-flex min-h-11 items-center text-sm font-semibold text-[var(--hw-navy)] underline underline-offset-2 hover:text-[var(--hw-gold-accessible)]"
                  >
                    Start Your Retirement Planning
                  </a>
                ) : null}
              </div>
            </article>
          );
        })}
      </div>
      </div>
    </section>
  );
}
