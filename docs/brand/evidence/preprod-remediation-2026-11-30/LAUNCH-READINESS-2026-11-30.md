# Highwater Capital — Launch Readiness Report (Updated)

**Date:** 2026-11-30  
**Preserves:** Release candidate `9313b21` + approved branding scope  
**Constraint:** No deploy, no unauthorized campaigns, no Ads budget changes, no DNS TXT changes

## Overall: **GSC BLOCKER CLEARED — BRANDING DEPLOY + TURNSTILE REMAIN**

Google Search Console Domain verification is complete. It is **no longer** a deployment blocker.

---

## 1. Google Search Console (founder-verified)

| Check | Status |
|---|---|
| Domain property `highwaterctl.com` | **PASS** — verified |
| Homepage indexed / on Google | **PASS** |
| HTTPS | **PASS** |
| Sitemap Success (12 pages) | **PASS** |
| Organic clicks / impressions | **PASS** (0 / 0 expected early) |
| Instagram GSC property | **PASS** — connected |
| Redundant HTML verification token | **Not required** — do not add |
| DNS verification records | **Preserve** — do not modify |

---

## 2. Sitemap audit (12 URLs)

| # | URL | HTTP | Indexable | Canonical (live prod) | Verdict |
|---|---|---|---|---|---|
| 1 | `https://www.highwaterctl.com/` | 200 | Yes (public marketing) | Missing in live HTML* | **PASS** public · canonical fix in RC source |
| 2 | `/retirement` | 200 | Yes (education) | Correct www | **PASS** |
| 3 | `/annuities` | 200 | Yes (education) | Correct www | **PASS** |
| 4 | `/life-insurance` | 200 | Yes (education) | Correct www | **PASS** |
| 5 | `/resources` | 200 | Yes (education) | Correct www | **PASS** |
| 6 | `/partners/rhp-insurance` | 200 | Yes (`index,follow`) | Missing in live HTML* | **PASS** public · canonical fix in RC source |
| 7 | `/partners/.../retirement` | 200 | Yes | Missing* | **PASS** · intake CTA “opening soon” (no unauthorized form) |
| 8 | `/partners/.../annuities` | 200 | Yes | Missing* | **PASS** · intake closed |
| 9 | `/partners/.../annuities/fixed` | 200 | Yes | Missing* | **PASS** · intake closed |
| 10 | `/partners/.../annuities/fixed-indexed` | 200 | Yes | Missing* | **PASS** · intake closed |
| 11 | `/partners/.../life-insurance` | 200 | Yes | Missing* | **PASS** · links to authorized life intake |
| 12 | `https://app.highwaterctl.com/c/rhp-insurance/fl-life-consultations` | 200 | Yes (`index,follow`) | Correct app host | **PASS** — authorized RHP life intake |

\*Source now emits `alternates.canonical` for homepage + partner pages; **requires branding deploy** to appear on prod.

### Exclusions verified

| Path | Result |
|---|---|
| Unauthorized retirement campaign `/c/.../fl-retirement-annuity-consultations` | **404 + noindex** · **not** in sitemap |
| `/app/`, `/login`, `/api/`, `/auth/`, CRM | Disallowed in `robots.txt` · **not** in sitemap |
| `ALTUS_RHP_RETIREMENT_PUBLIC_INDEX` intake URL | Only added when flag true — currently excluded |

---

## 3. Google organic vs Google Ads attribution

| Channel | Separation mechanism | Status |
|---|---|---|
| Organic | `channel=google_organic`, `utm_medium=organic` | **PASS** |
| Ads | `channel=google_ads`, `utm_medium=cpc`, `paid=true` | **PASS** |
| Infer from gclid | Maps to `google_ads` | **PASS** |
| Infer from google referrer (no click id) | Maps to `google_organic` | **PASS** |
| Conversion sanitize | No assessment answers / PII to GA | **PASS** |

Acquisition center UI now splits **Google organic (free)** vs **Google Ads / paid ($0)** link lists.

---

## 4. Free organic search reporting in ALTUS

| Item | Status |
|---|---|
| `/app/marketing/social-launch` | Updated with **Organic search performance (free)** panel |
| GSC snapshot | Founder-reported impressions/clicks/discovered pages (defaults 0/0/12 as of 2026-11-30) |
| First-party organic leads | Shown separately from Google Ads leads |
| Paid API / budget | **Not used** — free GSC UI + ALTUS CRM attribution only |
| Env knobs | `HIGHWATER_GSC_*` documented in `.env.example` |

---

## 5. Preserved

| Item | Status |
|---|---|
| RHP FL life intake | **PASS** — live 200, sitemap #12 |
| RC `9313b21` branding/logo/hero scope | **PASS** — preserved; this update is additive SEO/reporting |
| No retirement/annuity campaign activation | **PASS** |
| No Ads budget change | **PASS** |
| No deploy | **PASS** |

---

## 6. Remaining Turnstile + deployment requirements

### Turnstile

| Item | Status | Owner |
|---|---|---|
| Production keys on Vercel `altus` | Likely present (Phase 3.1) — do not rotate | Founder confirm in Vercel |
| Local keys | Missing in `.env.local` | Engineering local only |
| Hostname `app.highwaterctl.com` | Required for life intake | Confirm in Cloudflare |
| Hostname `www.highwaterctl.com` | **Required** before www forms/widgets | Founder Cloudflare action |
| Mode | Controlled by `ALTUS_TURNSTILE_MODE` + launch gates | Founder |

### Deployment (explicit founder approval required)

1. **Branding + SEO canonical deploy** (recommended next)  
   - Ships RC logo/hero/favicon/OG + homepage/partner canonicals + organic reporting UI  
   - Keep `HIGHWATER_PUBLIC_LAUNCH` behavior unchanged unless separately authorized  
   - Smoke: www homepage assets, 12 sitemap URLs, life intake 200, robots disallow private paths  

2. **Do not** set `HIGHWATER_LEGAL_DOCUMENTS_STATUS=approved` without counsel  

3. **Do not** allowlist retirement/annuity campaigns  

4. Rollback: previous Vercel deployment; prefer not closing authorized life intake  

---

## 7. Scoreboard

| Requirement | Verdict |
|---|---|
| GSC verification blocker | **REMOVED — PASS** |
| Audit 12 sitemap URLs | **PASS** (canonical gaps fixed in source; await deploy) |
| Public / authorized / indexable | **PASS** |
| Private CRM + unauthorized campaigns excluded | **PASS** |
| Organic vs Ads attribution separate | **PASS** |
| Free organic reporting in ALTUS | **PASS** (prepared) |
| Preserve life intake | **PASS** |
| Preserve RC 9313b21 branding | **PASS** |
| Turnstile www hostname | **BLOCKED** (founder) |
| Branding deploy to www | **BLOCKED** (awaiting founder approval) |
| Unauthorized campaign activation | **PASS** (not activated) |

---

## Founder next actions

1. Approve deploy of branding + SEO canonical + organic reporting changes  
2. Add `www.highwaterctl.com` to Turnstile hostnames (no secret rotation)  
3. After deploy: re-check homepage/partner canonical tags in URL Inspection  
4. Optionally refresh `HIGHWATER_GSC_IMPRESSIONS` / `CLICKS` in Vercel when GSC shows traffic  
5. Keep Ads budget at $0  

**Engineering complete for this request. No production deployment performed.**
