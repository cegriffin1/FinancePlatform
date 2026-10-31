"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import {
  PRIVACY_REQUEST_TYPES,
  privacyRequestTypeLabel,
  type PrivacyRequestType,
} from "@/domain/privacy/privacyRequest";
import { HighwaterMark } from "@/components/brand/HighwaterMark";
import { HIGHWATER_BRAND } from "@/domain/brand/highwater";

export function PrivacyRequestForm() {
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reference, setReference] = useState<string | null>(null);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const form = new FormData(e.currentTarget);
      const payload = {
        requestType: String(form.get("requestType") ?? ""),
        name: String(form.get("name") ?? ""),
        email: String(form.get("email") ?? ""),
        phone: String(form.get("phone") ?? "") || null,
        details: String(form.get("details") ?? ""),
        honeypot: String(form.get("companyWebsite") ?? ""),
      };
      const res = await fetch("/api/privacy-requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "Unable to submit your request.");
        return;
      }
      setReference(json.publicReference ?? null);
      e.currentTarget.reset();
    } catch {
      setError("Unable to submit your request. Please try again later.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-[var(--altus-section)] text-[var(--altus-text)]">
      <header className="border-b border-[var(--altus-border)] bg-[var(--altus-white)]">
        <div className="mx-auto flex max-w-[var(--altus-max)] items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <Link href="/privacy-policy" className="flex items-center gap-3 no-underline">
            <HighwaterMark className="h-8 w-8" />
            <span className="text-sm font-bold">{HIGHWATER_BRAND.name}</span>
          </Link>
          <Link
            href="/privacy-policy"
            className="text-sm font-semibold text-[var(--altus-blue)] hover:underline"
          >
            Privacy Policy
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-xl px-4 py-10 sm:px-6 sm:py-14">
        <h1 className="text-3xl font-bold tracking-tight">Privacy request</h1>
        <p className="mt-3 text-sm leading-relaxed text-[var(--altus-text-secondary)]">
          Use this form to inquire about privacy, request access or correction,
          ask for deletion, or withdraw consent for future contact. Submitting a
          request does not automatically delete records and does not guarantee a
          specific response timeframe.
        </p>

        {reference ? (
          <div
            role="status"
            className="mt-8 rounded-[var(--altus-radius)] border border-[var(--altus-border)] bg-[var(--altus-white)] p-5"
          >
            <p className="font-semibold text-[var(--altus-text)]">Request received</p>
            <p className="mt-2 text-sm text-[var(--altus-text-secondary)]">
              Your reference is{" "}
              <span className="font-mono font-semibold text-[var(--altus-text)]">
                {reference}
              </span>
              . Keep this reference for your records. An unverified email inbox is
              not used for this workflow.
            </p>
            <button
              type="button"
              className="mt-4 text-sm font-semibold text-[var(--altus-blue)] hover:underline"
              onClick={() => setReference(null)}
            >
              Submit another request
            </button>
          </div>
        ) : (
          <form
            onSubmit={onSubmit}
            className="mt-8 space-y-4 rounded-[var(--altus-radius)] border border-[var(--altus-border)] bg-[var(--altus-white)] p-5 shadow-[var(--altus-shadow)]"
          >
            <label className="block text-sm font-semibold">
              Request type
              <select
                name="requestType"
                required
                className="mt-1 min-h-12 w-full rounded-[10px] border border-[var(--altus-border)] px-3 text-sm font-normal"
                defaultValue="inquiry"
              >
                {PRIVACY_REQUEST_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {privacyRequestTypeLabel(type as PrivacyRequestType)}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-sm font-semibold">
              Full name
              <input
                name="name"
                required
                autoComplete="name"
                className="mt-1 min-h-12 w-full rounded-[10px] border border-[var(--altus-border)] px-3 text-sm font-normal"
              />
            </label>
            <label className="block text-sm font-semibold">
              Email
              <input
                name="email"
                type="email"
                required
                autoComplete="email"
                className="mt-1 min-h-12 w-full rounded-[10px] border border-[var(--altus-border)] px-3 text-sm font-normal"
              />
            </label>
            <label className="block text-sm font-semibold">
              Phone <span className="font-normal text-[var(--altus-text-secondary)]">(optional)</span>
              <input
                name="phone"
                type="tel"
                autoComplete="tel"
                className="mt-1 min-h-12 w-full rounded-[10px] border border-[var(--altus-border)] px-3 text-sm font-normal"
              />
            </label>
            <label className="block text-sm font-semibold">
              Details
              <textarea
                name="details"
                required
                rows={5}
                className="mt-1 w-full rounded-[10px] border border-[var(--altus-border)] px-3 py-2 text-sm font-normal"
                placeholder="Describe your request. Do not include passwords or full account numbers."
              />
            </label>
            {/* Honeypot */}
            <label className="hidden" aria-hidden>
              Company website
              <input name="companyWebsite" tabIndex={-1} autoComplete="off" />
            </label>
            {error ? (
              <p className="text-sm text-red-700" role="alert">
                {error}
              </p>
            ) : null}
            <button
              type="submit"
              disabled={submitting}
              className="min-h-12 w-full rounded-md bg-[var(--altus-blue)] px-4 py-3 text-sm font-semibold text-white disabled:opacity-60"
            >
              {submitting ? "Submitting…" : "Submit privacy request"}
            </button>
          </form>
        )}
      </main>
    </div>
  );
}
