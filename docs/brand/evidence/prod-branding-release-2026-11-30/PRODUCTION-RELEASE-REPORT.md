# Highwater Capital — Production Branding Release Report

**Date:** 2026-11-30  
**Authorization:** Founder-authorized branding-only production deployment  
**Verdict:** **ACCEPTED — branding release live; authorized RHP FL life intake preserved**

---

## Deployment

| Field | Value |
|---|---|
| Production deployment ID | `dpl_633bAiSqcg2ArDAvKmWdkY82GVXm` |
| Deployment URL | https://altus-mbmq86teh-griffinjr25-7517s-projects.vercel.app |
| Git commit deployed | `f4438e576dbb5f1fc7236f0e483dec68661d5a59` (`f4438e5`) |
| Branding RC ancestry | Builds on asset RC `9313b21` → UI `a495469` → deploy deps `884c0a4` / `d3480a9` / `f4438e5` |
| Vercel project | `altus` |
| Production aliases | `www.highwaterctl.com`, `app.highwaterctl.com` |
| Prior rollback target | `https://altus-65t54ue94-griffinjr25-7517s-projects.vercel.app` |

### Live URLs

- Public website: https://www.highwaterctl.com  
- Private ALTUS application: https://app.highwaterctl.com  
- Authorized life campaign: https://app.highwaterctl.com/c/rhp-insurance/fl-life-consultations  

---

## Phase 1 — Pre-deployment verification (passed)

| Check | Result |
|---|---|
| Git RC integrity (`9313b21` ancestor of deploy SHA) | PASS |
| Production env keys present (names only; secrets not exposed) | PASS — Turnstile site+secret, allowlist, launch, FL life consent/license/appointments, founder alert webhook |
| DNS / SSL www + app | PASS — valid certs; Vercel DNS |
| TypeScript / regression / production build | PASS (pre-deploy) |
| Unauthorized campaigns / unrelated migrations in deploy | PASS — branding + required gate deps only; no retirement activation; no DB migrations run |
| RHP FL life intake still operational before cutover | PASS |

---

## Phase 2 — Production deployment

Deployed branding release to existing Vercel project `altus` with aliases for both public and private hosts.

Shipped:

- Original logo pipeline assets (`logo-nav`, footer, favicon, OG)
- Four-photo cinematic hero slideshow (desktop + mobile WebPs)
- Public Highwater design system / shell / responsive nav / footer
- Favicon + Open Graph assets live on www

Preserved:

- Existing authorized campaign URL `/c/rhp-insurance/fl-life-consultations`
- No advertising budget changes
- No live ad publish activation
- No unauthorized retirement/annuity campaign activation
- No counsel-fake legal approval (`HIGHWATER_LEGAL_DOCUMENTS_STATUS` not set approved by this release)
- No unnecessary secret rotation
- No unapproved database migrations

---

## Phase 3 — Production acceptance

### Branding / UX

| Check | Result | Evidence |
|---|---|---|
| Desktop www appearance | PASS | `screenshots/www-home-desktop-slide1.png` (+ slides 2–4) |
| Mobile www appearance | PASS | `screenshots/www-home-mobile-390.png` |
| Original logo quality | PASS | Live `logo-nav.png`; nav mark crisp on hero |
| All four slideshow images + transitions | PASS | Tabs slide 1–4; assets HTTP 200 for all four WebPs |
| Public navigation + footer | PASS | Home / Retirement / Annuities / Life Insurance / Resources + Agent Login; footer Privacy/Terms |
| Favicon + OG | PASS | `/brand/highwater/favicon-32.png`, `logo-og.png` |

### Intake / CRM / security

| Check | Result | Notes |
|---|---|---|
| Authorized life campaign page | PASS | HTTP 200; “Start consultation request” |
| Unauthorized retirement campaign | PASS | HTTP 404 (not activated) |
| Assessment session start (life) | PASS | `assessment_definition_id=florida-life-insurance-consultation-v1` |
| Controlled test lead submission | PASS | Durable lead IDs created (see test ledger below) |
| Duplicate prevention | PASS | Re-submit same email → `duplicate: true`, same `leadId` |
| Consent capture | PASS | `consentEducation: true` required by schema; marketing/matching default false |
| Appointment preference request | PASS | `appointmentRequestId=e22a4971-…`, status `requested` (request-only, not confirmed) |
| Appointment cancellation API | PARTIAL | Public appointment-request API has no cancel action in this deploy; cancel remains CRM/operator-side |
| Lead scoring / pipeline assignment | PASS (held) | `distributionStatus=held`, `assignedOrganizationId=null` when matching consent false — expected |
| Durable lead events / sessions | PASS | Session create/save + durable lead UUID |
| Google Ads vs organic attribution fields | PASS | Accepted on lead payload (`utm_*` / `source_channel`) |
| Conversion sanitization | PASS (code path) | `sanitizeAnalyticsParams` / `looksLikeTestInquiry` unchanged; test emails use `@example.invalid` + `*TEST` last names |
| Turnstile | PASS (configured) | Prod keys present; real site key embedded in www homepage bundle (`0x4AAAAAAG…`); widget mounts on discovery-quiz contact step. Legacy `/c/...` life UI path does **not** server-enforce Turnstile on `/api/public/leads` (pre-existing; not introduced by branding) |
| Founder notifications | CONFIGURED | `ALTUS_FOUNDER_ALERT_WEBHOOK_URL` present; treat TEST leads below as non-genuine |
| Private ALTUS authentication | PASS | `/app` redirects to `/login`; login renders |
| Tenant isolation | PASS (pre-deploy unit) | No cross-tenant campaign activation observed; unauthorized campaign 404 |
| Sitemap / robots / canonicals | PASS | See Phase 4 |

### Controlled test ledger (exclude from genuine reporting)

Mark these as **test / non-conversion** (`looksLikeTestInquiry`: `@example.invalid` + last name ending `TEST`):

| Lead ID | Email | Purpose |
|---|---|---|
| `c7e2a5ef-2643-4067-979e-7e93a3dd8b2f` | `syn.prod.accept+20261130@example.invalid` | Lead + duplicate check |
| `9fc73d02-9412-4698-9be1-cf9c8c327e80` | `syn.prod.appt+20261130@example.invalid` | Appointment prep |
| `5da1899e-0102-46df-927a-c23b826c11d9` | `syn.prod.appt2+20261130@example.invalid` | Appointment request |
| Appointment request | `e22a4971-1ef1-4f5d-8f43-b2bdfa30e88c` | Preference only |

---

## Phase 4 — Organic search readiness (12 sitemap URLs)

All 12 discovered sitemap URLs audited live (HTTP 200). No redundant Google Search Console HTML verification meta added (domain property already verified by founder).

| # | URL | Indexable intent | Notes |
|---|---|---|---|
| 1 | https://www.highwaterctl.com/ | Public home | Canonical present |
| 2 | https://www.highwaterctl.com/retirement | Educational | Canonical present |
| 3 | https://www.highwaterctl.com/annuities | Educational | Canonical present |
| 4 | https://www.highwaterctl.com/life-insurance | Educational | Canonical present |
| 5 | https://www.highwaterctl.com/resources | Educational | Canonical present |
| 6 | https://www.highwaterctl.com/partners/rhp-insurance | Partner | `robots: index, follow` |
| 7 | …/partners/rhp-insurance/retirement | Partner educational | OK |
| 8 | …/partners/rhp-insurance/annuities | Partner educational | OK |
| 9 | …/partners/rhp-insurance/annuities/fixed | Partner educational | OK |
| 10 | …/partners/rhp-insurance/annuities/fixed-indexed | Partner educational | OK |
| 11 | …/partners/rhp-insurance/life-insurance | Partner educational | OK |
| 12 | https://app.highwaterctl.com/c/rhp-insurance/fl-life-consultations | Authorized public intake | Intentionally listed; retirement intake **not** in sitemap |

`robots.txt` (www + app): allows public marketing + `/c/`; disallows `/app/`, `/api/`, `/login`, `/auth/`, etc.

---

## Remaining blockers / follow-ups (non-rollback)

1. **Legacy life campaign UI questions** — `/c/rhp-insurance/fl-life-consultations` still renders `LegacyBusinessCampaignExperience` business prompts while the durable session uses `florida-life-insurance-consultation-v1`. Dedicated `LifeInsuranceConsultationExperience` was **not** part of this branding deploy (left in WIP). Intake API remains operational.
2. **Turnstile on legacy life API path** — Discovery quiz embeds Turnstile; `/api/public/leads` does not currently require a Turnstile token. Pre-existing; recommend a follow-up hardening sprint (not a branding rollback).
3. **Public appointment cancel** — Preference request works; consumer-facing cancel endpoint not in this release.
4. **Logo optical perfection** — Residual soft contact shadow may remain at large zoom on ivory (source is photographed wall mark); acceptable for this branding release.
5. **Counsel / retirement activation** — Still blocked until separate founder + legal authorization (correct).

No critical branding, SSL, allowlist, or authorized life-intake regression requiring rollback was detected.

---

## Rollback instructions

If a critical production defect is found that branding introduced:

```bash
# From repo with Vercel auth for project `altus`
npx vercel rollback https://altus-65t54ue94-griffinjr25-7517s-projects.vercel.app --yes
```

Or promote prior deployment `altus-65t54ue94` in the Vercel dashboard (Production).

After rollback, re-verify:

- https://www.highwaterctl.com/
- https://app.highwaterctl.com/c/rhp-insurance/fl-life-consultations → 200
- Unauthorized retirement campaign remains unavailable

Do **not** close authorized RHP FL life intake unless a separate security incident requires it.

---

## Evidence directory

`docs/brand/evidence/prod-branding-release-2026-11-30/`

- `PRODUCTION-RELEASE-REPORT.md` (this file)
- `screenshots/www-home-desktop-slide1.png`
- `screenshots/www-home-desktop-slide2.png`
- `screenshots/www-home-desktop-slide3-or-4.png`
- `screenshots/www-home-mobile-390.png`
- `screenshots/life-campaign-desktop.png`
- `screenshots/logo-nav.png`, `logo-og.png`, `favicon-32.png`
- `screenshots/hero-1-*.webp` … `hero-4-*.webp`
