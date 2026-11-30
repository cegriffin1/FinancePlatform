# Highwater Independent Acquisition — Implementation Report

**Date:** 2026-11-30  
**Status:** Engineering release candidate — **NOT deployed / NOT activated**  
**Preserves:** Live prod `dpl_5kSB7ZPRAca9bDCy7LxEjZpqM14r`, branding, RHP life campaign, GSC  

---

## Verdict

Highwater is implemented as an **independent educational acquisition** platform. All Highwater retirement leads remain under **ALTUS** (`altus` / `retirement-opportunity` / UUID `2f3c71dc-…`). External agency distribution defaults to **disabled**. RHP is **not** the default receiving agency. Q20 is a three-option next step; confirmation routes, resource center, nurture engine, and automations dashboard foundations are in place.

---

## Architecture

| Layer | Implementation |
|---|---|
| A. Highwater educational collection | Homepage copy + disclaimer updated; assessment gated; campaign `altus/retirement-opportunity` |
| B. ALTUS CRM | Lead tags/next_step on detail; distribution held/unassigned |
| C. Automated communications | `HIGHWATER_EDUCATION_NURTURE_V1` + synthetic adapters |
| D. External distribution | Off by default (`assigned_organization_id = null`, `distribution_status = held`) |
| E. Regulated services | Partner life campaign preserved separately; no Highwater→RHP retirement default |

**Durable ALTUS org UUID:** `8a052a6e-50f2-4392-b309-c774c92a1d9e`  
**Campaign UUID:** `2f3c71dc-0e03-417c-a9e6-661b446bf29c` (11 historical leads preserved)

---

## Route inventory (new / updated)

| Route | Purpose |
|---|---|
| `/assessment/retirement` | v2 assessment + Q20 next-step |
| `/assessment/retirement/confirmation/consultation` | Request vs confirmed copy (noindex) |
| `/assessment/retirement/confirmation/callback` | Callback acknowledgment (noindex) |
| `/assessment/retirement/confirmation/resources` | Education confirmation + featured links (noindex) |
| `/resources` | Resource center hub |
| `/resources/[category]` | Category listing |
| `/resources/[category]/[slug]` | Article / video stub |
| `/app/automations` | Private nurture workflow dashboard |
| `POST /api/public/retirement-next-step` | Persist next step + tags |

---

## Persistence / workflow

- Next step + tags: lead `assessment_answers.next_step`, `assessment_answers.tags` (JSON)  
- Nurture: in-memory `SimulationNurtureStore` (durable DB migration deferred until provider + founder approval)  
- Communications: `COMMUNICATION_PROVIDER=synthetic` default — never claims delivered without evidence  
- Funnel events extended: `next_step_selected`, `callback_requested`, `resources_requested`, `nurture_enrolled`, `unsubscribed`

---

## Tests / build

```
npx tsc --noEmit                         # PASS
npx vitest run nurtureEngine + branches  # PASS (16)
npx next build                           # PASS
```

---

## Outstanding founder actions

1. Counsel review of new disclaimer/intro (draft — not approved in env)  
2. Consent finalization  
3. Allowlist append `altus/retirement-opportunity` (keep life)  
4. Enable `NEXT_PUBLIC_HIGHWATER_RETIREMENT_ASSESSMENT_ENABLED` only after gates  
5. Configure real email/SMS provider if live nurture desired (no purchase without approval)  
6. Enable Vercel Deployment Protection for founder preview  
7. Explicit deploy approval (separate from this RC)  
8. Explicit **activation** approval (separate again)  

**Do not** activate retirement intake or deploy without approval.

---

## Deploy / rollback (after approval only)

```bash
npx vercel deploy --prod --yes
# rollback branding-known-good:
npx vercel rollback https://altus-mbmq86teh-griffinjr25-7517s-projects.vercel.app --yes
```

Intake-only rollback: remove `altus/retirement-opportunity` from allowlist; unset enable flag.

---

## Activation package

Updated (RHP default removed):  
`docs/brand/evidence/retirement-assessment-activation-prep-2026-11-30/FOUNDER-ACTIVATION-PACKAGE.md`
