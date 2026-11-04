"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

/**
 * Non-blocking floating banner — honest about simulation vs live.
 * Does not cover primary content on mobile (bottom-safe padding).
 */
export function FloatingCapabilityBanner({
  title,
  body,
  href = "/app/marketing/connected-accounts",
  hrefLabel = "Connection center",
}: {
  title: string;
  body: string;
  href?: string;
  hrefLabel?: string;
}) {
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    try {
      if (sessionStorage.getItem("altus_beta_banner_dismissed") === "1") {
        setDismissed(true);
      }
    } catch {
      /* ignore */
    }
  }, []);

  if (dismissed) return null;

  return (
    <div
      role="status"
      className="pointer-events-none fixed inset-x-0 bottom-0 z-40 flex justify-center p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:bottom-4 md:justify-end md:p-4"
    >
      <div className="pointer-events-auto flex max-w-md items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50/95 px-4 py-3 text-amber-950 shadow-lg backdrop-blur supports-[backdrop-filter]:bg-amber-50/90 motion-reduce:transition-none">
        <div className="min-w-0 flex-1">
          <p className="text-xs font-bold uppercase tracking-[0.14em]">{title}</p>
          <p className="mt-1 text-sm leading-snug">{body}</p>
          <Link
            href={href}
            className="mt-2 inline-block text-sm font-semibold underline"
          >
            {hrefLabel}
          </Link>
        </div>
        <button
          type="button"
          className="shrink-0 rounded-md px-2 py-1 text-xs font-semibold text-amber-900/80 hover:bg-amber-100"
          onClick={() => {
            setDismissed(true);
            try {
              sessionStorage.setItem("altus_beta_banner_dismissed", "1");
            } catch {
              /* ignore */
            }
          }}
        >
          Dismiss
        </button>
      </div>
    </div>
  );
}
