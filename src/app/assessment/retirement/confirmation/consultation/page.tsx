"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { HighwaterPublicShell } from "@/components/highwater/HighwaterPublicShell";
import { hwLinkButtonClass } from "@/components/highwater/ui/HwButton";
import { HIGHWATER_PUBLIC_DISCLAIMER } from "@/domain/brand/highwater";

type StoredConfirmation = {
  nextStep?: string;
  confirmed?: boolean;
  label?: string;
  message?: string;
  icsPath?: string | null;
  preferredContact?: string;
  timeZone?: string;
};

export default function ConsultationConfirmationPage() {
  const [data, setData] = useState<StoredConfirmation | null>(null);

  useEffect(() => {
    try {
      const raw = sessionStorage.getItem("hw_ret_confirmation");
      if (raw) setData(JSON.parse(raw) as StoredConfirmation);
    } catch {
      setData(null);
    }
  }, []);

  const confirmed = data?.confirmed === true;

  return (
    <HighwaterPublicShell>
      <div className="mx-auto max-w-[720px] px-5 py-16 md:py-24">
        <p className="hw-label">Retirement assessment</p>
        <h1 className="mt-3 text-3xl text-[var(--hw-navy)] md:text-4xl">
          {confirmed
            ? "Your consultation has been scheduled"
            : "Your consultation request has been received"}
        </h1>
        <p className="mt-4 text-base leading-relaxed text-[var(--hw-slate)]">
          {confirmed
            ? "Thank you for completing your retirement quiz! Your consultation has been scheduled. A retirement professional will contact you before your appointment to confirm the details. We look forward to helping you explore your retirement options!"
            : "Thank you for completing your retirement quiz! Your consultation request has been received. We will contact you regarding availability and next steps."}
        </p>

        {(data?.label || data?.preferredContact) && (
          <dl className="mt-8 space-y-3 rounded-2xl border border-[var(--hw-border)] bg-white p-6 text-sm">
            {data.label ? (
              <div>
                <dt className="font-semibold text-[var(--hw-navy)]">
                  {confirmed ? "Appointment" : "Preferred time"}
                </dt>
                <dd className="mt-1 text-[var(--hw-slate)]">{data.label}</dd>
              </div>
            ) : null}
            {data.timeZone ? (
              <div>
                <dt className="font-semibold text-[var(--hw-navy)]">Timezone</dt>
                <dd className="mt-1 text-[var(--hw-slate)]">{data.timeZone}</dd>
              </div>
            ) : null}
            {data.preferredContact ? (
              <div>
                <dt className="font-semibold text-[var(--hw-navy)]">
                  Contact method
                </dt>
                <dd className="mt-1 text-[var(--hw-slate)]">
                  {data.preferredContact}
                </dd>
              </div>
            ) : null}
            <div>
              <dt className="font-semibold text-[var(--hw-navy)]">Duration</dt>
              <dd className="mt-1 text-[var(--hw-slate)]">
                Typically 30–60 minutes when confirmed
              </dd>
            </div>
          </dl>
        )}

        <div className="mt-8 flex flex-wrap gap-3">
          {confirmed && data?.icsPath ? (
            <a href={data.icsPath} className={hwLinkButtonClass("primary")}>
              Add to calendar
            </a>
          ) : null}
          <Link href="/resources" className={hwLinkButtonClass("secondary")}>
            Explore educational resources
          </Link>
        </div>

        {!confirmed ? (
          <p className="mt-6 text-sm text-[var(--hw-slate)]">
            This is a consultation <strong>request</strong>, not a confirmed
            booking, until availability is verified and a reservation exists.
          </p>
        ) : null}

        <p className="mt-10 text-xs leading-relaxed text-[var(--hw-slate)]">
          {HIGHWATER_PUBLIC_DISCLAIMER}
        </p>
      </div>
    </HighwaterPublicShell>
  );
}
