# Highwater Capital / ALTUS — Final Remediation Sprint Report

**Date:** 2026-11-30  
**Continues:** `docs/brand/evidence/preprod-acceptance-2026-11-29/`  
**Constraint honored:** No platform rebuild, no counsel approval faked, no unauthorized campaign activation, no Ads budget changes, no production deploy

## Overall verdict: **ENGINEERING READY FOR FOUNDER GATES — NOT DEPLOYED**

**Update 2026-11-30:** Google Search Console Domain property verified by founder. GSC is **no longer** a deployment blocker. See `LAUNCH-READINESS-2026-11-30.md`.

Engineering blockers that can be fixed without founder credentials are resolved. Remaining items are founder / counsel / Cloudflare dashboard actions.

---

## PHASE 1 — Original logo cleanup

| Requirement | Status | Notes |
|---|---|---|
| Preserve navy H / gold wave / lettering / proportions | **PASS** | Raster-only pipeline from `highwater-capital-original.png`; no SVG/AI redraw |
| Remove wall texture + edge halos | **PASS** (improved) | Edge flood-fill + halo peel + orphan component drop + baked-shadow remap |
| Verify on ivory / white / navy | **PASS** | `logo-on-ivory.png`, `logo-on-white.png`, `logo-on-navy.png` |
| Optimize nav/mobile/footer/favicon | **PASS** | Regenerated `logo-nav*.png`, `logo-footer.png`, `logo-og.png`, favicons |
| Preserve 4-photo cinematic slideshow | **PASS** | Hero WebPs untouched |
| Perfect cutout without damage | **LIMITATION** | Source is a **photograph of a dimensional mark on textured wall**. Baked wall-shadows cannot become optically perfect on every background without a studio-flat master from brand. Residual soft contact shadow near edges may still read faintly on ivory at large zoom. |

**Evidence:** `logo-before-after-ivory.png`, background plates above  
**Processor:** `scripts/brand/process-highwater-logo.mjs`

---

## PHASE 2 — Engineering fixes

| Check | Status |
|---|---|
| `siteMode.test.ts` NODE_ENV assign | **PASS** — removed illegal write; Vitest `NODE_ENV=test` + `VERCEL_ENV=development` covers intent |
| `complianceBypass.test.ts` | **PASS** — aligned with life-path controls (no `privacy_notice` for life templates) |
| Journey / appointment unit fixtures | **PASS** — test-only `LEGAL=approved` + consent flags; does **not** approve production |
| `npx tsc --noEmit` | **PASS** (exit 0) |
| `next lint` | **PASS** (warnings only; pre-existing GA/GTM / unused vars) |
| Unit + relevant integration tests | **PASS** — 17 files / 78 tests |
| Production build | **PASS** |
| Tenant isolation | **PASS** — `tenant-isolation.test.ts` |
| Public branding regression | **PASS** — siteMode + tracked URLs + allowlist |

---

## PHASE 3 — Production configuration reconciliation

**Vercel CLI not installed in this environment** — production secrets were **not** printed. Findings use prior Phase 3.1 evidence + live HTTP/DNS probes.

### Turnstile blocker classification

| Option | Verdict |
|---|---|
| **A. Missing local env** | **YES** — `.env.local` has no `NEXT_PUBLIC_TURNSTILE_SITE_KEY` / `TURNSTILE_SECRET_KEY` |
| **B. Missing staging** | **UNKNOWN** without staging dashboard access |
| **C. Missing production** | **LIKELY CONFIGURED** per Phase 3.1 launch report (keys on Vercel `altus`); homepage HTML correctly omits widget; life intake loads client-side |
| **D. www hostname authorization** | **FOUNDER ACTION** — `scripts/ops/phase31-turnstile-www-hostname.md` requires adding `www.highwaterctl.com` in Cloudflare Turnstile hostname list (keep `app.highwaterctl.com`) |

**Do not rotate production secrets** for hostname-only work.

### Domains

| Host | DNS | SSL | Routing |
|---|---|---|---|
| `www.highwaterctl.com` | Vercel `76.76.21.21` + vercel-dns CNAME | Let’s Encrypt through **2027-02-23** | HTTP 200 · title Highwater Capital |
| `app.highwaterctl.com` | vercel-dns | Let’s Encrypt through **2027-01-13** | HTTP 200 · title ALTUS \| By Highwater Capital |

Authorized life campaign `app.../c/rhp-insurance/fl-life-consultations` → **200** (preserved).  
Live ad publish remains gated (`ALLOW_LIVE_AD_PUBLISH` unset locally; Phase 3.1: advertising disabled).

**Prod brand assets:** current www HTML still lacks favicon/OG/`logo-nav` (frozen brand build **not yet deployed**).

---

## PHASE 4 — Customer journey and CRM

| Requirement | Status | Evidence |
|---|---|---|
| Q1 state / Q2 age / branching / validation / Q20 scheduler | **PASS** | `retirementOpportunityV2.test.ts` |
| Contact + consent + appointment preference + duplicate prevention | **PASS** (sim unit) | `appointment-request.test.ts`, `customer-journey-qa.test.ts` |
| CRM lead / answers / scoring / pipeline / attribution / isolation | **PASS** (sim unit) | customer-journey QA + tenant-isolation |
| Calendar busy-block / slot revalidation | **PASS** (unit) | retirementOpportunityV2 calendar tests |
| Live staging scheduler / confirmation E2E | **BLOCKED** | Local launch `HIGHWATER_PUBLIC_LAUNCH=closed` → slots `403 LAUNCH_GATE_CLOSED`; no gate bypass |
| Retirement / annuity campaign activation | **PASS** (not activated) | Staging retirement remains Coming Soon; allowlist life-only |
| Exclude synthetic from genuine reporting | **PASS** | analytics `looksLikeTestInquiry` / exclude flags |

---

## PHASE 5 — Google Ads and SEO

| Requirement | Status |
|---|---|
| Preserve Ads/organic URLs + UTM | **PASS** — tracked URL suites unchanged / green |
| Conversion sanitize (no assessment answers) | **PASS** — `sanitizeAnalyticsParams` |
| Sitemap / robots | **PASS** — live on www |
| Canonical / OG / favicon in **source** | **PASS** — `layout.tsx` wired |
| Canonical / OG / favicon on **prod www** | **BLOCKED** — awaiting brand deploy |
| GSC | **BLOCKED** (founder) — apex TXT `google-site-verification=G4-hioJ5Dxr_IKpgxnpejBnYO9q1HHik5iNVBfCVT9g` is **sufficient for Domain property**; redundant HTML meta **not required** if domain verify succeeds. Founder must click Verify + submit sitemap. |

---

## PHASE 6 — Legal and launch separation

| Release decision | Legal / gate requirement | Blocks? |
|---|---|---|
| **1. Public branding deploy** (www logo/hero/favicon/OG) | None for static marketing HTML | **Engineering ready** — founder deploy approval only |
| **2. Authorized RHP FL life intake** | `ALTUS_PUBLIC_CONSENT_APPROVED` + FL life license/appointments + allowlist + Turnstile; **NOT** `HIGHWATER_LEGAL_DOCUMENTS_STATUS` | Preserve existing; do not close unnecessarily |
| **3. Highwater corporate Privacy/Terms** | `HIGHWATER_LEGAL_DOCUMENTS_STATUS=approved` after counsel | Blocks Highwater-owned retirement / non-life intake when launch open |
| **4. Retirement / annuity campaigns** | Separate RHP retirement consent + annuity authority flags + allowlist entry | **Must stay inactive** until founder auth |
| **5. Advanced ALTUS features / live ads** | `ALLOW_LIVE_AD_PUBLISH` + `FOUNDER_LIVE_AD_APPROVAL` | Remains off |

`scripts/ops/production-release-commands.sh` updated to document this separation.  
**Never** set `HIGHWATER_LEGAL_DOCUMENTS_STATUS=approved` without genuine counsel authorization. No new compliance bypasses.

---

## PHASE 7 — Deployment preparation (no deploy)

### Change summary (release candidate)

- Logo processing pipeline hardened; regenerated Highwater raster variants + evidence plates  
- Fixed `siteMode.test.ts` TypeScript failure  
- Aligned compliance bypass test with life-vs-Highwater legal separation  
- Restored appointment / customer-journey unit suites via **test-only** env fixtures  
- Clarified production release preconditions for life vs Highwater counsel docs  

### Build / tests

- `tsc --noEmit`: PASS  
- `next build`: PASS  
- Vitest (relevant): 78/78 PASS  
- Lint: warnings only  

### Env differences (local vs intended prod)

| Key | Local | Prod intent (do not change without approval) |
|---|---|---|
| Turnstile keys | unset | keep existing Vercel values |
| `HIGHWATER_PUBLIC_LAUNCH` | `closed` | keep closed through brand deploy smoke; open only for authorized activation |
| `HIGHWATER_LEGAL_DOCUMENTS_STATUS` | unset (draft) | remain draft until counsel |
| Allowlist | unset locally | `rhp-insurance/fl-life-consultations` |
| GSC verification meta | unset | optional if Domain TXT already verifies |

### Migrations

None required for this branding/test remediation RC.

### Backup

Confirm Vercel deploy rollback target + Supabase PITR before any prod cutover (founder).

### Existing campaign protection

- Do not remove life allowlist entry  
- Do not add retirement/annuity allowlist entries  
- Rollback must **not** require closing life intake if it was already authorized open  

### Deploy commands (founder only)

```bash
# Closed-gate brand deploy — DO NOT RUN without approval
npx vercel deploy --prod --yes   # project: altus
# Smoke www homepage logo/hero/favicon/OG
# Confirm app life campaign still 200
# Rollback: vercel rollback <prior-deployment>
```

See also: `scripts/ops/production-release-commands.sh`

### Smoke plan

1. www: logo on ivory header, 4 slides, favicon, OG debugger  
2. app login remains ALTUS  
3. life campaign intake 200; Turnstile widget loads  
4. retirement campaign URLs remain closed / Coming Soon  
5. POST public leads without auth → launch gate behavior as configured  

### Rollback

1. Vercel instant rollback to prior deployment  
2. Prefer **not** flipping `HIGHWATER_PUBLIC_LAUNCH` if life intake was already live  
3. DNS unchanged unless founder authorizes  

---

## PHASE 8 — Evidence index

| Artifact | Path |
|---|---|
| Logo before/after | `logo-before-after-ivory.png` |
| Logo on ivory/white/navy | `logo-on-*.png` |
| Homepage desktop | `remediation-hw-home-desktop.png` |
| Slideshow captures | `remediation-slide-*.png` (plus prior acceptance set) |
| This report | `REMEDIATION-REPORT.md` |

---

## Founder actions remaining (not engineering)

1. Approve **branding-only** production deploy of frozen Highwater assets  
2. Cloudflare Turnstile: add `www.highwaterctl.com` hostname (no secret rotation)  
3. GSC: verify Domain property with existing TXT; submit sitemap  
4. Counsel: Privacy/Terms before Highwater retirement public intake  
5. Explicit approval before opening launch / adding retirement allowlist  
6. Optional: supply studio-flat logo master if residual photo fringe is unacceptable  

## Engineering complete

- Logo cleanup pipeline + regenerated assets  
- TypeScript / test / build green  
- Legal/launch separation documented in release script  
- RC evidence package written  
- **No production deployment performed**
