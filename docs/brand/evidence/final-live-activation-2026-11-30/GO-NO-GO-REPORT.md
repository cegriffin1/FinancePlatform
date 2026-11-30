# Highwater Capital — Final Live Activation GO / NO-GO

**Date:** 2026-11-30  
**Production deployment:** `dpl_BPUpPyQbMpT1BJaJC8nYrdNc4Ysk`  
**Commit:** `3be6e7d`  
**Verdict:** **NO-GO — intake not activated**

Legal documents and public consent are **not** genuinely approved. Per founder constraint, no allowlist append, no legal-status flip, no `NEXT_PUBLIC_HIGHWATER_RETIREMENT_ASSESSMENT_ENABLED`, and no redeploy were performed.

---

## 1. Synthetic three-journey / CRM (engineering)

| Check | Result |
|---|---|
| Branch / Q20 acceptance | PASS — `retirementBranchAcceptance.test.ts` (7) |
| Nurture engine | PASS — `nurtureEngine.test.ts` (6) |
| Opportunity + scoring | PASS — `retirementOpportunityV2.test.ts` (11) |
| CRM tags / persistence rules | PASS — `retirement-crm.test.ts` (4) |
| Funnel metrics exclude synthetics | PASS — `retirementFunnelMetrics.test.ts` (1) — `excluded_test_leads` |
| Public production intake walkthrough | **BLOCKED** — assessment gated; campaign not allowlisted (correct until activation) |

Full three-journey with CRM persistence against production APIs was **not** executed live (would require illegal activation or counsel-bypass). Unit/CRM path coverage is green; production remains closed.

---

## 2. Legal / privacy / consent — genuine approval audit

| Item | Production status |
|---|---|
| `HIGHWATER_LEGAL_DOCUMENTS_STATUS` | **Absent** → code treats as `draft` (`highwaterLegalConfig.ts`) |
| `NEXT_PUBLIC_HIGHWATER_RETIREMENT_ASSESSMENT_ENABLED` | **Absent** → public assessment unavailable |
| `highwater-public-consent-v2.1` | Still **`draft_for_legal_review: true`** in `src/domain/compliance/consent.ts` |
| Highwater Privacy / Terms counsel sign-off | **Not recorded** — do not fabricate |
| Public disclaimer counsel sign-off | **Not recorded** |
| `ALTUS_PUBLIC_CONSENT_APPROVED` | Present (life / separately authorized path only — **does not** approve Highwater retirement legal) |

### Exact outstanding documents & approvals (founder)

1. **Counsel approval** of Highwater public Privacy Policy + Terms of Use.  
2. **Counsel approval** of homepage / assessment educational disclaimer copy.  
3. **Finalize** customer consent `highwater-public-consent-v2.1` (education required; marketing + matching optional) — clear `draft_for_legal_review` only after genuine approval.  
4. **Written founder authorization** to activate intake (separate from gated deploy of `3be6e7d`).  
5. Only then set production:  
   - `HIGHWATER_LEGAL_DOCUMENTS_STATUS=approved`  
   - Append allowlist `altus/retirement-opportunity` (preserve life)  
   - `NEXT_PUBLIC_HIGHWATER_RETIREMENT_ASSESSMENT_ENABLED=true` + **redeploy** (public flag bake-in)

**Not fabricated. Not set.**

---

## 3. Lead ownership (ALTUS campaign)

| Field | Value | Status |
|---|---|---|
| Org | `altus` / `8a052a6e-50f2-4392-b309-c774c92a1d9e` | Architecture locked |
| Campaign | `retirement-opportunity` | UUID **`2f3c71dc-0e03-417c-a9e6-661b446bf29c`** |
| Public path | `/c/altus/retirement-opportunity` | **404** (not on allowlist — correct) |
| Distribution default | held / unassigned_pool | External distribution off by default |
| RHP life | `rhp-insurance/fl-life-consultations` | **200** — preserved |

No Highwater retirement leads are being collected publicly; when activated, intake is wired to this ALTUS campaign only (no RHP default receiver).

---

## 4. Founder notifications / callback / manual follow-up

| Capability | Status |
|---|---|
| `ALTUS_FOUNDER_ALERT_WEBHOOK_URL` | Present in production |
| Alert types (`new_lead_received`, CRM/compliance failures, etc.) | Implemented in `founderAlerts.ts` + lead pipeline |
| Callback / consultation next-step tags | Implemented (`callback_requested`, `consultation_requested`, `education_requested`) |
| Manual CRM follow-up | ALTUS app leads UI (login) — authorized path |
| Live email / SMS automation | **Disabled** — `COMMUNICATION_PROVIDER` not configured for live; stay synthetic until providers + consent verified |

---

## 5. Activation steps — **NOT EXECUTED**

Per steps 5–9 of the activation brief: skipped because counsel/consent approval and explicit founder activation authorization are incomplete.

---

## 6–10. Public / security / reporting (current production)

| Check | Result |
|---|---|
| Homepage CTA → full assessment | **NO** — CTA links `/assessment/retirement` → **Coming soon** (no collection) |
| Three confirmation journeys (prod) | Routes exist; live intake gated |
| Turnstile | Required on public leads (mode/keys present); launch remains fail-closed for unallowlisted |
| Tenant isolation | Retirement campaign **404**; life **200** |
| Duplicate prevention / intake engine | Present in codebase; not exercised on prod Highwater path while gated |
| External distribution | Off / held default |
| Ads budget | Unchanged ($0 / no purchases) |
| Genuine traffic metrics | Funnel metrics exclude synthetic/test leads (unit verified) |

---

## Production URLs

| Surface | URL | Now |
|---|---|---|
| Homepage | https://www.highwaterctl.com | 200 |
| Assessment CTA target | https://www.highwaterctl.com/assessment/retirement | → unavailable / Coming soon |
| ALTUS retirement campaign | https://www.highwaterctl.com/c/altus/retirement-opportunity | 404 |
| RHP life | https://www.highwaterctl.com/c/rhp-insurance/fl-life-consultations | 200 |
| Resources | https://www.highwaterctl.com/resources | 200 |
| App CRM | https://app.highwaterctl.com/app/leads | login |

**Deploy:** `dpl_BPUpPyQbMpT1BJaJC8nYrdNc4Ysk` · **Commit:** `3be6e7d`

---

## Rollback (if later activated)

**Intake-only:**
```
ALTUS_PUBLIC_LAUNCH_CAMPAIGN_ALLOWLIST=rhp-insurance/fl-life-consultations
NEXT_PUBLIC_HIGHWATER_RETIREMENT_ASSESSMENT_ENABLED=false
```
Redeploy after public-flag change.

**Full site known-good:** promote / alias to `dpl_633bAiSqcg2ArDAvKmWdkY82GVXm`

---

## Founder action required for GO

Reply with **explicit written activation authorization** only after:

- [ ] Counsel approves Privacy/Terms  
- [ ] Counsel approves disclaimer  
- [ ] Consent `highwater-public-consent-v2.1` finalized (not draft)  
- [ ] Confirm: keep email/SMS off initially; manual follow-up only  
- [ ] Confirm: append `altus/retirement-opportunity`; preserve life  
- [ ] Confirm: Ads budget remains unchanged  

Until then: **NO-GO**. Production stays gated. No genuine Highwater retirement leads will enter ALTUS until activation is authorized and executed.
