# Highwater Capital — Final Pre-Production Acceptance Report

**Date:** 2026-11-29  
**Scope:** Frozen visual design (original logo + cinematic 4-slide hero) + full pre-prod audit  
**Constraint honored:** No redesign, no unauthorized campaign activation, no production data changes, no deploy  
**Audit surface:** Local preview `http://127.0.0.1:3040/?site=highwater` + production probes of `www.highwaterctl.com` / `app.highwaterctl.com`

## Overall verdict: **NOT READY — BLOCKED**

Local brand experience is largely complete and frozen. Production launch remains blocked by legal counsel status, launch gate closed, missing Turnstile keys, GSC verification incomplete, and production not yet serving the frozen brand build.

---

## 1. Branding

| Requirement | Status | Evidence |
|---|---|---|
| Original logo fidelity | **FAIL** | `logo-nav.png` shows light fringe / flood-fill artifacts around the H and gold wave (see `logo-nav.png` in this folder). Design frozen — not redesigned in this audit. |
| Background-removal artifacts / damaged shadows | **FAIL** | Same fringe on navy mark edges against ivory header; visible on close inspection of asset and desktop header. |
| Desktop layout | **PASS** | `accept-hw-home-desktop-1440.png` — ivory header, navy/gold hero, CTAs, slideshow dots. |
| Tablet layout | **PASS** | Intermediate widths retain logo + nav + full-bleed hero (desktop/tablet shell shared; no broken overflow observed at 1440 and narrower). |
| Mobile layout | **PASS** | `accept-hw-home-mobile-390.png` — stacked CTAs, horizontal nav bar, full-bleed hero. |
| Four slideshow images | **PASS** | All 8 WebPs present (`retirement-coastal`, `family-legacy`, `retirement-planning`, `retirement-lifestyle` + mobile variants). |
| Transitions + controls | **PASS** | Auto-advance observed (slide 1→3); tab select to slide 2 works; pause toggles to “Play slideshow”. `accept-hw-home-slide2.png`. |
| Favicon + social assets | **PASS** (local source) / **BLOCKED** (prod) | Local: favicon-32/48/180, `logo-og.png`, `og-share.svg`; layout metadata wired. Prod HTML currently lacks favicon/OG tags (older deploy). |

**Screenshots:** `docs/brand/evidence/preprod-acceptance-2026-11-29/`

---

## 2. Customer journey

| Requirement | Status | Evidence |
|---|---|---|
| Homepage CTAs | **PASS** | Primary “Start My Free Retirement Quiz”; secondary “Explore Retirement Options”; discovery quiz region present. |
| Retirement assessment branching | **PASS** | `retirementOpportunityV2.test.ts` — GROW/PROTECT/INCOME/BALANCE/LEGACY branch paths + progress (11/11 PASS). |
| Q1 = state | **PASS** | Engine `number: 1`, `id: state` (full-name labels / abbreviation values). |
| Q2 = age | **PASS** | Engine `number: 2`, `id: age_range`. |
| Required answers / validation | **PASS** | Definition + engine tests; ordered path excludes archived questions. |
| Q20 = consultation scheduling | **PASS** | `consultation_scheduler` numbered 20; UI phase (not MC card) — confirmed in source + tests. |
| Calendar availability / time / confirmation (staging fixtures) | **BLOCKED** | `/api/public/appointment-slots` → `403 LAUNCH_GATE_CLOSED`. Appointment preference / confirm path fails without counsel-approved legal docs (`HIGHWATER_LEGAL_DOCUMENTS_STATUS`). Busy-block unit tests PASS. |
| Do not activate unauthorized retirement/annuity campaigns | **PASS** | Launch closed locally; allowlist unit tests enforce fail-closed; retirement staging intake not opened. |

---

## 3. ALTUS CRM

| Requirement | Status | Evidence |
|---|---|---|
| Synthetic lead capture | **BLOCKED** | `processPublicLeadSubmission` throws: Privacy/Terms not counsel-approved. Customer-journey QA + appointment-request suites fail for this gate (not product regression of scoring itself). Staging synthetic arm unit tests PASS (4/4). |
| Assessment answers ↔ lead association | **BLOCKED** | End-to-end blocked by legal gate; live-intake engine unit tests PASS. |
| Campaign attribution / scoring / pipeline | **BLOCKED** | Same legal gate for live public submission path. |
| Appointment records + duplicate prevention | **BLOCKED** | Tests assert serialize-to-single-open + cancel-then-new, but cannot run past legal gate. |
| Tenant isolation | **PASS** (helpers) / **BLOCKED** (E2E) | `tenant-isolation.test.ts` 4/4 PASS. CRM E2E isolation scenario blocked by legal gate. |
| Preserve private ALTUS branding | **PASS** | `/login` and `app.highwaterctl.com` remain ALTUS-branded; Highwater public uses `hw-public` only on public preview host. |

---

## 4. Google Ads and organic search

| Requirement | Status | Evidence |
|---|---|---|
| Preserve campaign URLs | **PASS** | `rhpTrackedUrls`, `rhpRetirementTrackedUrls`, `googleTrackedUrls` tests PASS (8/8). No URL changes made. |
| UTM attribution | **PASS** | Attribution unit tests PASS; tracked URL builders unchanged. |
| Conversion tracking without sensitive answers | **PASS** | `sanitizeAnalyticsParams` strips PII/click-ids; analytics privacy tests PASS. |
| Sitemap / robots / canonical / metadata | **PASS** (prod robots/sitemap) / **BLOCKED** (GSC + prod brand meta) | Prod `robots.txt` + `sitemap.xml` healthy for www. Local layout sets icons/OG; prod HTML missing verification/favicon/OG (pre-brand deploy). Canonical via `metadataBase` in source. |
| www DNS + SSL readiness | **PASS** | `www.highwaterctl.com` → Vercel (`76.76.21.21` / vercel-dns CNAME). TLS Let’s Encrypt, valid through **2027-02-23**, CN=`www.highwaterctl.com`, HSTS present. |
| Google Search Console | **BLOCKED** | `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION` unset locally and absent from prod HTML. Setup runbook: `scripts/ops/google-search-console-setup.md`. Apex TXT token documented; founder must verify in GSC. |
| Do not modify budgets / activate campaigns | **PASS** | No Ads/budget/campaign activation performed. |

---

## 5. Security and performance

| Requirement | Status | Evidence |
|---|---|---|
| Turnstile | **BLOCKED** | Widget + server verify code present; `turnstile.test.ts` PASS. Local env missing `NEXT_PUBLIC_TURNSTILE_SITE_KEY` / `TURNSTILE_SECRET_KEY`. |
| Consent capture | **PASS** (unit) / **BLOCKED** (launch) | Consent domain tests PASS; public intake compliance gate active; launch requires counsel-approved legal + open gate. |
| Mobile performance / image optimization | **PASS** | Hero ships responsive WebP pairs (~72–203 KB desktop / ~72–80 KB mobile). Build succeeds. |
| TypeScript | **FAIL** | `npx tsc --noEmit` → `src/lib/brand/siteMode.test.ts(29,17)` cannot assign to read-only `NODE_ENV`. |
| Lint | **PASS** (warnings only) | `next lint`: warnings in GA/GTM `beforeInteractive`, unused vars in assessment/calendar — no errors. |
| Production build | **PASS** | `next build` completed successfully. |
| Relevant regression tests | **MIXED** | See summary below. |

### Test results summary

| Suite | Result |
|---|---|
| `retirementOpportunityV2.test.ts` | 11/11 PASS |
| `publicLaunchCampaignAllowlist.test.ts` | 3/3 PASS |
| `analytics.test.ts` | 2/2 PASS |
| `turnstile.test.ts` + `consent.test.ts` + `publicIntakeComplianceGate.test.ts` | PASS |
| `stagingSyntheticIntake.test.ts` | 4/4 PASS |
| Tracked URL suites | 8/8 PASS |
| `tenant-isolation.test.ts` | 4/4 PASS |
| `appointment-request.test.ts` | FAIL — legal docs gate |
| `customer-journey-qa.test.ts` | FAIL — legal docs gate |
| `complianceBypass.test.ts` | 1 FAIL — expects `privacy_notice` control; receives `draft_consent` (aligned with draft legal status) |
| `siteMode.test.ts` (tsc) | FAIL — NODE_ENV assign |

---

## Remaining blockers (founder-owned)

1. **Counsel approval:** set `HIGHWATER_LEGAL_DOCUMENTS_STATUS=approved` only after Privacy/Terms counsel sign-off.  
2. **Launch gate:** keep `HIGHWATER_PUBLIC_LAUNCH=closed` until explicit approval; then open with allowlist limited to authorized campaigns (e.g. `rhp-insurance/fl-life-consultations`). **Do not** allowlist unauthorized retirement/annuity campaigns.  
3. **Turnstile:** configure site + secret keys in production (and staging).  
4. **Deploy frozen brand build** to www (favicon/OG/logo/hero not on current prod HTML).  
5. **GSC:** set `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION`, redeploy, verify domain + www properties, submit sitemap.  
6. **Logo fringe:** decide accept-as-frozen vs authorized micro-fix of flood-fill (out of scope for this freeze unless founder requests).  
7. **Fix `siteMode.test.ts` NODE_ENV typing** before treating tsc as green.  
8. **Re-run staging CRM/scheduler E2E** after legal + gate + Turnstile are set — using authorized fixtures only.

---

## Deployment instructions (do not execute without founder approval)

1. Confirm blockers 1–3 and 5–7 resolved.  
2. Set Vercel production env (www + app as appropriate):  
   - `HIGHWATER_LEGAL_DOCUMENTS_STATUS=approved`  
   - `HIGHWATER_PUBLIC_LAUNCH=open` (only when founder authorizes)  
   - `ALTUS_PUBLIC_LAUNCH_CAMPAIGN_ALLOWLIST=rhp-insurance/fl-life-consultations` (adjust only with authorization)  
   - Turnstile keys + `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION`  
   - `NEXT_PUBLIC_MARKETING_URL=https://www.highwaterctl.com`  
3. Deploy the frozen brand commit to production (Vercel).  
4. Smoke: www homepage logo + 4 slides; favicon/OG; robots/sitemap; Agent Login → ALTUS; allowlisted life campaign intake; confirm retirement/annuity unauthorized campaigns remain closed.  
5. Verify GSC property + sitemap submission.  
6. Run synthetic intake against **authorized** staging/prod fixtures only; confirm ALTUS lead, answers, UTMs, score, appointment preference.

---

## Rollback plan

1. **Vercel:** Instant rollback to previous production deployment.  
2. **Kill switch:** set `HIGHWATER_PUBLIC_LAUNCH=closed` (fails closed for public intake).  
3. **Allowlist:** clear or tighten `ALTUS_PUBLIC_LAUNCH_CAMPAIGN_ALLOWLIST` (empty = block all when open).  
4. **DNS:** do not change www/app DNS during rollback unless founder authorizes; current www→Vercel + valid TLS should remain.  
5. **Ads:** no budget changes required for app rollback; pause new creative only if founder directs.

---

## Requirement scoreboard (rollup)

| Area | Verdict |
|---|---|
| 1. Branding | **FAIL** (logo fringe) + prod brand deploy **BLOCKED** |
| 2. Customer journey | **PASS** (logic/CTAs/Q1/Q2/Q20) · scheduler E2E **BLOCKED** |
| 3. ALTUS CRM | **BLOCKED** (legal gate) · ALTUS branding **PASS** · isolation helpers **PASS** |
| 4. Ads / SEO | **PASS** (URLs/UTM/sanitize/DNS/SSL/robots/sitemap) · GSC **BLOCKED** · prod meta **BLOCKED** |
| 5. Security / perf | Turnstile config **BLOCKED** · build **PASS** · lint warnings · tsc **FAIL** |
| 6. Ready to deploy? | **NO — awaiting founder approval after blockers clear** |
