"use client";

import { useId, useState } from "react";
import { ChevronDown } from "lucide-react";
import { isRetirementAssessmentPubliclyEnabled } from "@/lib/retirementIntakeConfig";

type FaqItem = { q: string; a: string };

export function HighwaterFaq() {
  const intakeOpen = isRetirementAssessmentPubliclyEnabled();
  const baseId = useId();
  const [open, setOpen] = useState<number | null>(0);

  const items: FaqItem[] = [
    {
      q: "What is the free retirement assessment?",
      a: "It is a guided educational questionnaire that helps you explore retirement priorities, goals, and preferences one question at a time. It is designed for learning — not to sell a specific product.",
    },
    {
      q: "Do I need to purchase anything?",
      a: "No. Completing the assessment does not obligate you to purchase any product or service.",
    },
    {
      q: "Is the assessment educational?",
      a: "Yes. Highwater Capital provides educational information only. The assessment does not create an advisor–client relationship and is not individualized financial, tax, legal, investment, or insurance advice.",
    },
    {
      q: "What happens after I complete the assessment?",
      a: intakeOpen
        ? "You choose how you would like to take the next step: schedule a consultation where available, request a callback, or explore educational resources. We follow up according to the option you select and the contact preferences you provide."
        : "When the assessment opens for public enrollment, you will be able to choose a consultation, callback, or educational resources. Until then, you can explore our resource center anytime.",
    },
    {
      q: "Can I explore educational resources without scheduling a consultation?",
      a: "Yes. Educational articles and guides in our resource center are available without scheduling a consultation or opting into marketing messages.",
    },
    {
      q: "What is an annuity?",
      a: "An annuity is a contract typically issued by an insurance company. Some contracts emphasize income; others emphasize accumulation with optional features. Annuities involve tradeoffs such as fees, surrender charges, and liquidity limits. Educational overviews are available in our annuities resources — this is not a recommendation.",
    },
    {
      q: "How is my personal information handled?",
      a: "When you submit contact details through an authorized assessment, we use that information to deliver your educational summary and any follow-up you request. See our Privacy Policy for details on access, correction, and withdrawal of consent for future contact.",
    },
    {
      q: "Does Highwater Capital provide financial advice?",
      a: "No. Highwater Capital is an independent educational and marketing platform. We do not provide individualized financial, tax, legal, investment, or insurance advice, and we do not act as a licensed insurance agency or investment adviser. Where available, regulated services are provided independently by appropriately licensed and authorized professionals.",
    },
  ];

  return (
    <section
      className="border-y border-[var(--hw-border)]/70 bg-white"
      aria-labelledby={`${baseId}-heading`}
    >
      <div className="mx-auto max-w-[820px] px-5 py-16 md:py-24">
        <p className="hw-label">FAQ</p>
        <h2
          id={`${baseId}-heading`}
          className="mt-3 text-3xl text-[var(--hw-navy)] md:text-4xl"
        >
          Questions people often ask
        </h2>
        <div className="mt-10 divide-y divide-[var(--hw-border)]/80 rounded-2xl border border-[var(--hw-border)] bg-[color-mix(in_srgb,var(--hw-ivory)_40%,white)]">
          {items.map((item, index) => {
            const expanded = open === index;
            const panelId = `${baseId}-panel-${index}`;
            return (
              <div key={item.q} className="px-5 py-1">
                <h3>
                  <button
                    type="button"
                    className="flex w-full items-center justify-between gap-4 py-4 text-left text-base font-semibold text-[var(--hw-navy)]"
                    aria-expanded={expanded}
                    aria-controls={panelId}
                    onClick={() => setOpen(expanded ? null : index)}
                  >
                    <span>{item.q}</span>
                    <ChevronDown
                      className={`h-5 w-5 shrink-0 text-[var(--hw-gold-accessible)] transition-transform duration-300 ${
                        expanded ? "rotate-180" : ""
                      }`}
                      aria-hidden
                    />
                  </button>
                </h3>
                <div
                  id={panelId}
                  role="region"
                  hidden={!expanded}
                  className="pb-4 text-sm leading-relaxed text-[var(--hw-slate)]"
                >
                  {item.a}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
