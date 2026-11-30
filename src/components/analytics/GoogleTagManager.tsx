"use client";

import Script from "next/script";

/**
 * Optional GTM container. Loads only when NEXT_PUBLIC_GTM_CONTAINER_ID is set.
 * Consent Mode defaults denied; tags that require consent should respect dataLayer updates.
 */
export function GoogleTagManager() {
  const containerId = process.env.NEXT_PUBLIC_GTM_CONTAINER_ID?.trim();
  if (!containerId || !/^GTM-[A-Z0-9]+$/i.test(containerId)) {
    return null;
  }

  return (
    <>
      <Script id="altus-gtm-consent" strategy="beforeInteractive">
        {`
window.dataLayer = window.dataLayer || [];
window.dataLayer.push({
  'gtm.start': new Date().getTime(),
  event: 'gtm.js',
  analytics_storage: 'denied',
  ad_storage: 'denied'
});
        `}
      </Script>
      <Script id="altus-gtm" strategy="afterInteractive">
        {`
(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':
new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],
j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src=
'https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);
})(window,document,'script','dataLayer','${containerId}');
        `}
      </Script>
      <noscript>
        <iframe
          src={`https://www.googletagmanager.com/ns.html?id=${containerId}`}
          height="0"
          width="0"
          style={{ display: "none", visibility: "hidden" }}
          title="Google Tag Manager"
        />
      </noscript>
    </>
  );
}
