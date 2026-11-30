"use client";

import Script from "next/script";

/**
 * Configurable GA4 loader with Consent Mode defaults denied.
 * Measurement ID from NEXT_PUBLIC_GA_MEASUREMENT_ID — unset = no script.
 * Does not send PII; conversion helpers live in lib/acquisition/analytics.
 */
export function GoogleAnalytics() {
  const measurementId = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID?.trim();
  if (!measurementId || !/^G-[A-Z0-9]+$/i.test(measurementId)) {
    return null;
  }

  return (
    <>
      <Script id="altus-ga4-consent" strategy="beforeInteractive">
        {`
window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
window.gtag = gtag;
gtag('consent', 'default', {
  ad_storage: 'denied',
  ad_user_data: 'denied',
  ad_personalization: 'denied',
  analytics_storage: 'denied',
  wait_for_update: 500
});
gtag('js', new Date());
gtag('config', '${measurementId}', {
  anonymize_ip: true,
  send_page_view: false,
  allow_google_signals: false,
  allow_ad_personalization_signals: false
});
        `}
      </Script>
      <Script
        src={`https://www.googletagmanager.com/gtag/js?id=${measurementId}`}
        strategy="afterInteractive"
      />
    </>
  );
}
