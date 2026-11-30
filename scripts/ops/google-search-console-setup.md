# Google Search Console — founder setup (Highwater + RHP)

## Status — VERIFIED (2026-11-30)

| Item | Result |
|---|---|
| Domain property | `highwaterctl.com` — verified |
| Homepage | `https://www.highwaterctl.com/` — on Google / indexed |
| HTTPS | Passed |
| Sitemap | `https://www.highwaterctl.com/sitemap.xml` — Success |
| Discovered pages | 12 |
| Organic clicks / impressions | 0 / 0 (early index) |
| Instagram Search Console | Connected |

**Do not** add redundant HTML verification tokens or modify existing DNS TXT verification records.

---

Historical setup notes (kept for rollback / new environments):

## 1. Properties to create

1. **Domain property:** `highwaterctl.com` (DNS TXT at your DNS host)
2. **URL-prefix property:** `https://www.highwaterctl.com` (HTML tag or DNS)

Also keep/verify app property if intake pages remain on app:

3. **URL-prefix (intake):** `https://app.highwaterctl.com`

### HTML tag verification (www)

1. Open [Google Search Console](https://search.google.com/search-console).
2. Add property → **URL prefix** → `https://www.highwaterctl.com`
3. Choose **HTML tag** verification.
4. Copy the `content=` token from the meta tag Google shows.
5. Set production env (Vercel):
   - `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION=<token>`
   - `NEXT_PUBLIC_MARKETING_URL=https://www.highwaterctl.com`
6. Redeploy production (separate authorization for material deploy).
7. Click **Verify** in Search Console.

### DNS domain verification

1. Add property → **Domain** → `highwaterctl.com`
2. Add the TXT record Google provides at the DNS host.
3. Wait for DNS propagation, then verify.
4. **Do not** change A/CNAME records for www/app without founder DNS cutover authorization.

**Existing apex TXT (do not delete):**  
`google-site-verification=G4-hioJ5Dxr_IKpgxnpejBnYO9q1HHik5iNVBfCVT9g`  

If Search Console already issued this token, open the Domain property and click **Verify**. If Google shows a *different* TXT token, add Google’s new TXT as an **additional** record alongside the existing one — never replace email or other TXT records.

## 2. Sitemap submission

After www is on Vercel and verified:

1. Search Console → Sitemaps
2. Submit: `https://www.highwaterctl.com/sitemap.xml`
3. Confirm robots: `https://www.highwaterctl.com/robots.txt`

Expected marketing URLs (after www cutover):

- `https://www.highwaterctl.com/`
- `https://www.highwaterctl.com/partners/rhp-insurance`
- `https://www.highwaterctl.com/partners/rhp-insurance/retirement`
- `https://www.highwaterctl.com/partners/rhp-insurance/annuities`
- `https://www.highwaterctl.com/partners/rhp-insurance/life-insurance`

Live life intake (until campaign migration):

- `https://app.highwaterctl.com/c/rhp-insurance/fl-life-consultations`

Retirement intake URL is included **only** when `ALTUS_RHP_RETIREMENT_PUBLIC_INDEX=true`.

Request indexing manually in URL Inspection — do **not** use Indexing API.

Private paths (`/app`, `/api`, `/auth`, `/login`, …) remain disallowed / `noindex`.

## 3. Google Business Profile website link

Paste the tracked GBP URL from `/app/marketing/social-launch` (Google ecosystem → Google Business Profile).

Do **not** invent reviews, ratings, or unverified insurance claims.

## 4. GA4 / GTM (optional, $0 ads)

Set only after creating properties (no PII events are sent by ALTUS code):

- `NEXT_PUBLIC_GA_MEASUREMENT_ID=G-XXXXXXXXXX`
- `NEXT_PUBLIC_GTM_CONTAINER_ID=GTM-XXXXXXX` (optional)

Consent Mode defaults to denied; analytics storage is granted only after marketing consent on the funnel.

## 5. Paid Google Ads / YouTube

Authorized advertising budget remains **$0**. Tracked paid URLs are prepared for future use — do not enable spend without founder authorization.
