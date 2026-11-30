import Link from "next/link";
import { HIGHWATER_EDUCATION_NURTURE_V1 } from "@/application/automation/nurtureEngine";

export const metadata = {
  title: "Automations | ALTUS",
  robots: { index: false, follow: false },
};

/**
 * Private ALTUS automation dashboard (foundation).
 * Shows workflow definitions; delivery remains synthetic until a provider is configured.
 */
export default function AutomationsPage() {
  const workflow = HIGHWATER_EDUCATION_NURTURE_V1;

  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-500">
            ALTUS · Workflows
          </p>
          <h1 className="mt-2 text-2xl font-semibold text-slate-900">
            Automations
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-slate-600">
            Organization-scoped educational nurture and follow-up templates.
            External agency distribution remains disabled by default. Delivery
            uses the synthetic adapter until a real provider is configured —
            never report delivered without evidence.
          </p>
        </div>
        <Link
          href="/app"
          className="rounded-md border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          Back to workspace
        </Link>
      </div>

      <section className="mt-8 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              {workflow.name}
            </h2>
            <p className="text-sm text-slate-600">
              {workflow.id} · v{workflow.version} · org {workflow.orgSlug} ·{" "}
              <span className="font-medium text-amber-700">paused (not live)</span>
            </p>
          </div>
        </div>

        <div className="mt-6 overflow-x-auto">
          <table className="min-w-full text-left text-sm">
            <thead className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="py-2 pr-4">Day</th>
                <th className="py-2 pr-4">Template</th>
                <th className="py-2 pr-4">Channel</th>
                <th className="py-2">Notes</th>
              </tr>
            </thead>
            <tbody>
              {workflow.steps.map((step) => (
                <tr key={step.id} className="border-b border-slate-100">
                  <td className="py-3 pr-4 font-medium text-slate-900">
                    {step.dayOffset}
                  </td>
                  <td className="py-3 pr-4 text-slate-700">{step.templateKey}</td>
                  <td className="py-3 pr-4 text-slate-700">{step.channel}</td>
                  <td className="py-3 text-slate-500">
                    {step.channel === "email"
                      ? "Requires marketing consent"
                      : step.channel === "sms"
                        ? "Requires SMS consent"
                        : "Internal only"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="mt-6 grid gap-4 md:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <h3 className="font-semibold text-slate-900">Reusable templates</h3>
          <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-slate-600">
            <li>Consultation confirmation (transactional)</li>
            <li>Appointment reminders 24h / 1h (confirmed only)</li>
            <li>Callback follow-up task + founder notify</li>
            <li>Educational nurture (Highwater v1)</li>
          </ul>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <h3 className="font-semibold text-slate-900">Provider readiness</h3>
          <p className="mt-2 text-sm text-slate-600">
            `COMMUNICATION_PROVIDER` defaults to <code>synthetic</code>. Configure
            a real email/SMS adapter, SPF/DKIM/DMARC, unsubscribe, and SMS STOP
            before enabling live sends. Do not purchase providers without founder
            approval.
          </p>
        </div>
      </section>
    </div>
  );
}
