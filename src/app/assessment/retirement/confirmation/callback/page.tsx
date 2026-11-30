"use client";

import Link from "next/link";
import { HighwaterPublicShell } from "@/components/highwater/HighwaterPublicShell";
import { hwLinkButtonClass } from "@/components/highwater/ui/HwButton";
import { HIGHWATER_PUBLIC_DISCLAIMER } from "@/domain/brand/highwater";
import { isRetirementAssessmentPubliclyEnabled } from "@/lib/retirementIntakeConfig";

export default function CallbackConfirmationPage() {
  const professionalsAvailable = isRetirementAssessmentPubliclyEnabled();

  return (
    <HighwaterPublicShell>
      <div className="mx-auto max-w-[720px] px-5 py-16 md:py-24">
        <p className="hw-label">Retirement assessment</p>
        <h1 className="mt-3 text-3xl text-[var(--hw-navy)] md:text-4xl">
          Callback request received
        </h1>
        <p className="mt-4 text-base leading-relaxed text-[var(--hw-slate)]">
          {professionalsAvailable
            ? "Thank you for completing your retirement quiz! Your callback request has been received. A retirement professional will be in touch shortly to discuss your results and answer any questions you may have."
            : "Thank you for completing your retirement quiz! Your callback request has been recorded for internal follow-up. We will contact you regarding next steps as authorized capacity allows — this acknowledgment does not promise immediate professional availability."}
        </p>

        <ul className="mt-8 list-disc space-y-2 pl-5 text-sm text-[var(--hw-slate)]">
          <li>What happens next: an authorized Highwater/ALTUS teammate reviews your request.</li>
          <li>Leads remain inside ALTUS until the founder authorizes external distribution.</li>
          <li>You can explore educational resources anytime while you wait.</li>
        </ul>

        <div className="mt-8 flex flex-wrap gap-3">
          <Link href="/resources" className={hwLinkButtonClass("primary")}>
            Open resource center
          </Link>
          {professionalsAvailable ? (
            <Link
              href="/assessment/retirement"
              className={hwLinkButtonClass("secondary")}
            >
              Prefer to schedule a consultation?
            </Link>
          ) : null}
        </div>

        <p className="mt-10 text-xs leading-relaxed text-[var(--hw-slate)]">
          {HIGHWATER_PUBLIC_DISCLAIMER}
        </p>
      </div>
    </HighwaterPublicShell>
  );
}
