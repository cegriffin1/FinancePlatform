import Link from "next/link";

export default function SettingsPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-[var(--altus-text)]">Settings</h1>
        <p className="mt-2 text-sm text-[var(--altus-text-secondary)]">
          Organization branding, membership, roles, and integration connections.
        </p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Link
          href="/app/marketing/connected-accounts"
          className="rounded-[12px] border border-[var(--altus-border)] bg-white p-5 shadow-[var(--altus-shadow)] transition hover:-translate-y-0.5"
        >
          <h2 className="text-lg font-bold text-[var(--altus-text)]">Connected Accounts</h2>
          <p className="mt-2 text-sm text-[var(--altus-text-secondary)]">
            Connect Facebook, Instagram, TikTok, and LinkedIn business accounts.
          </p>
        </Link>
        <Link
          href="/app/settings/integrations"
          className="rounded-[12px] border border-[var(--altus-border)] bg-white p-5 shadow-[var(--altus-shadow)] transition hover:-translate-y-0.5"
        >
          <h2 className="text-lg font-bold text-[var(--altus-text)]">Ad provider tools</h2>
          <p className="mt-2 text-sm text-[var(--altus-text-secondary)]">
            Legacy Meta / LinkedIn / Google Ads simulation controls.
          </p>
        </Link>
        <Link
          href="/app/settings/integrations/calendar"
          className="rounded-[12px] border border-[var(--altus-border)] bg-white p-5 shadow-[var(--altus-shadow)] transition hover:-translate-y-0.5"
        >
          <h2 className="text-lg font-bold text-[var(--altus-text)]">Calendar integrations</h2>
          <p className="mt-2 text-sm text-[var(--altus-text-secondary)]">
            Native ALTUS calendar and Apple iCloud CalDAV for consultation availability.
          </p>
        </Link>
        <Link
          href="/app/calendar"
          className="rounded-[12px] border border-[var(--altus-border)] bg-white p-5 shadow-[var(--altus-shadow)] transition hover:-translate-y-0.5"
        >
          <h2 className="text-lg font-bold text-[var(--altus-text)]">Calendar</h2>
          <p className="mt-2 text-sm text-[var(--altus-text-secondary)]">
            Appointments, availability settings, and manual blocks.
          </p>
        </Link>
        <Link
          href="/app/settings/notifications"
          className="rounded-[12px] border border-[var(--altus-border)] bg-white p-5 shadow-[var(--altus-shadow)] transition hover:-translate-y-0.5"
        >
          <h2 className="text-lg font-bold text-[var(--altus-text)]">
            Agent email notifications
          </h2>
          <p className="mt-2 text-sm text-[var(--altus-text-secondary)]">
            Highwater retirement agent alerts, recipients, and delivery status.
          </p>
        </Link>
      </div>
    </div>
  );
}
