# Highwater Capital / ALTUS — Gated Assessment Production Deployment

**Date:** 2026-11-30  
**Authorization:** Engineering deployment only — **not** live retirement campaign activation  
**Verdict:** **ACCEPTED — gated RC live; retirement intake remains disabled; RHP FL life preserved**

---

## Phase 5 — Deployment summary

| Field | Value |
|---|---|
| Production deployment ID | `dpl_5kSB7ZPRAca9bDCy7LxEjZpqM14r` |
| Deployed commit | `e8a3b55282b2c5541c12c1f5287bbac69185e926` (`e8a3b55`) |
| Authorized RC base | `689e92bc718cb633fe4da629c6e577dcadac32ac` (`689e92b`) |
| Security hotfixes on top of RC | `54185ff` (Turnstile+allowlist on leads), `e8a3b55` (404 non-allowlisted campaign pages) |
| Public website | https://www.highwaterctl.com |
| Private ALTUS | https://app.highwaterctl.com |
| Life campaign (preserved) | https://app.highwaterctl.com/c/rhp-insurance/fl-life-consultations |
| Founder assessment preview | https://altus-dpvts3zoo-griffinjr25-7517s-projects.vercel.app/assessment/retirement |
| ALTUS funnel dashboard | https://app.highwaterctl.com/app/campaigns → open campaign → **Live funnel** (login required) |
| Rollback deployment ID | `dpl_633bAiSqcg2ArDAvKmWdkY82GVXm` (branding release `f4438e5`) |
| Rollback URL | https://altus-mbmq86teh-griffinjr25-7517s-projects.vercel.app |

Production aliases confirmed on this deploy: `www.highwaterctl.com`, `app.highwaterctl.com`.

**Not set (correct):** `NEXT_PUBLIC_HIGHWATER_RETIREMENT_ASSESSMENT_ENABLED`  
**Not changed:** Ads budget, paid services, legal approval flags, production allowlist (life-only)

---

## Phase 1 — Pre-deploy security

| Check | Result |
|---|---|
| RC integrity (`689e92b` present; deploy includes RC + security hotfixes) | PASS |
| Rollback target recorded (`dpl_633bAiSq…`) | PASS |
| TypeScript / regression / production build | PASS |
| Turnstile `mode=off` ambiguity | **RESOLVED** — when `HIGHWATER_PUBLIC_LAUNCH` is open, `ALTUS_TURNSTILE_MODE=off` still **requires** Siteverify (`isTurnstileRequiredForRequest` fail-closes). "off" is only meaningful for isolated local/sim with launch closed. |
| Legacy `/api/public/leads` Turnstile gap | **CLOSED** in `54185ff` — server verifies token + allowlist before persistence |
| Production security bypass | None enabled |

### Production Turnstile / allowlist probes (post-deploy)

| Case | HTTP | Result |
|---|---|---|
| Missing / empty token (life allowlisted) | 403 | `BOT_CHECK_FAILED` — Missing or invalid bot verification token |
| Invalid token | 403 | `BOT_CHECK_FAILED` — invalid, expired, or already used |
| Non-allowlisted retirement submit | 403 | `CAMPAIGN_NOT_ACTIVATED` |
| Replay | Covered by unit test + Cloudflare single-use; invalid/expired path verified live |

---

## Phase 2 — Gated production deployment

Shipped:

- Retirement-opportunity-v2 assessment components, CRM sections, funnel analytics
- Homepage CTA remains educational (“Learn About the Retirement Assessment”) — does **not** open intake
- `/assessment/retirement` → 307 `/assessment/unavailable` on production
- `/c/altus/retirement-opportunity` → **404** while launch open and not allowlisted
- Life UI with Turnstile widget; leads API enforces Siteverify

Preserved: logo, cinematic slideshow, RHP life campaign, GSC, Ads attribution, CRM records, private ALTUS.

---

## Phase 3 — Production verification

| Check | Result |
|---|---|
| Public homepage branding | PASS — screenshots/`01-www-home-desktop.png` |
| Life insurance campaign | PASS — “Start consultation request”; `02-life-campaign.png` |
| Private ALTUS login | PASS — `/login` 200 |
| Retirement feature gating | PASS — unavailable + campaign 404 |
| Turnstile enforcement | PASS — see probes above |
| Unauthorized retirement leads | None created |
| Tenant isolation | PASS — non-allowlisted campaign blocked at page + API |

**Branches / CRM / funnel / appointment request vs confirmed:** verified in RC automated suites (not re-creating production leads). Walkthrough UI evidence: `screenshots/walkthrough/` (from restore). CRM + Live funnel require founder login to ALTUS.

**Founder preview:** Preview deploy with `ALTUS_FOUNDER_ASSESSMENT_PREVIEW=true` renders the assessment shell without enabling production intake. Public lead API on preview remains `LAUNCH_GATE_CLOSED`. Full interactive questionnaire evidence remains the restore walkthrough screenshots; do not enable production allowlist for synthetic demos.

---

## Phase 4 — Activation package (NOT activated)

### Campaign identity — do not assume

| Field | Current engineering default | Activation decision required |
|---|---|---|
| Organization slug (reported) | `altus` | **Re-confirm** — Highwater/ALTUS is a platform/CRM, **not** a licensed insurance agency |
| Campaign slug (reported) | `retirement-opportunity` | May remain Highwater educational acquisition **or** move to RHP-owned campaign |
| Assessment | `retirement-opportunity-v2` | Keep |
| Durable campaign UUID | **Not inventable** — confirm in ALTUS CRM after provisioning | Founder must record UUID |
| Legal entity / receiving agency | Must be a **licensed** entity (likely **RHP Insurance** for insurance consultations) | Counsel + founder |
| Assigned licensed agents | Not assigned by this deploy | Founder / RHP |

Prior ops package (`scripts/ops/rhp-retirement-activation-authorization.md`) recommends a **separate** RHP campaign (`rhp-insurance/fl-retirement-annuity-consultations`) for annuity/retirement insurance intake and explicitly: **do not activate `altus/retirement-opportunity` for RHP** without a deliberate ownership decision.

### Outstanding requirements (before any activation)

1. **Retirement consultation scope** — education-only vs insurance consultation; exclude securities/variable products unless separately authorized  
2. **Annuity licensing & appointments** — FLDFS agency + agent annuity line authority; carrier appointments  
3. **Agent training / CE** — annuity-specific where required  
4. **Advertising approval** — copy/compliance; **budget remains $0** unless separately authorized  
5. **Privacy Policy / Terms** — Highwater counsel approval → only then `HIGHWATER_LEGAL_DOCUMENTS_STATUS=approved`  
6. **Customer consent** — finalize Highwater public consent version (currently draft-labeled)  
7. **Data sharing authorization** — matching/share with receiving agency  
8. **Data retention** — retention schedule + deletion process  
9. **State eligibility** — which states may submit  
10. **Campaign allowlist** — append chosen `org/slug` **without removing** `rhp-insurance/fl-life-consultations`  
11. **Agent scheduling availability** — busy blocks / confirmed booking workflow  
12. **Public enable flag** — `NEXT_PUBLIC_HIGHWATER_RETIREMENT_ASSESSMENT_ENABLED=true` only after above  

Reuse FL life licensing evidence where applicable; **annuity/retirement lines require additional verification**.

### Exact founder activation checklist (when ready — separate authorization)

```
[ ] Confirm legal entity + receiving agency (RHP vs other licensed org)
[ ] Confirm/create durable campaign UUID + slug in ALTUS
[ ] Counsel approves Privacy/Terms → set HIGHWATER_LEGAL_DOCUMENTS_STATUS=approved
[ ] Approve consent copy
[ ] Verify annuity/retirement licensing, appointments, training (if insurance scope)
[ ] Append allowlist entry (keep life)
[ ] Set NEXT_PUBLIC_HIGHWATER_RETIREMENT_ASSESSMENT_ENABLED=true
[ ] Confirm Turnstile hostnames (www + app) with real keys
[ ] Configure agent schedules
[ ] Explicit written activation approval (separate from this deploy)
```

**Do not** set legal approval flags or allowlist retirement without that written activation approval.

---

## Rollback

```bash
npx vercel rollback https://altus-mbmq86teh-griffinjr25-7517s-projects.vercel.app --yes
# deployment id: dpl_633bAiSqcg2ArDAvKmWdkY82GVXm
```

Preserves prior branding + authorized life intake.

---

## Evidence

Directory: `docs/brand/evidence/retirement-assessment-gated-deploy-2026-11-30/`

- Production homepage, life campaign, unavailable gate, founder preview shell screenshots  
- Walkthrough: `screenshots/walkthrough/` (restore evidence)  
- Security probe results: this report Phase 1/3  

### Commits related to this release

```
e8a3b55 fix: 404 non-allowlisted campaign pages while launch is open
54185ff fix: enforce Turnstile and allowlist on public leads API
689e92b release: gated retirement-opportunity-v2 readiness candidate
```

Post-deploy founder-preview helpers (`d1e95a0`…`6cf4654`) exist on the branch for non-production preview only and were **not** required for the production gate behavior already live on `e8a3b55`.
