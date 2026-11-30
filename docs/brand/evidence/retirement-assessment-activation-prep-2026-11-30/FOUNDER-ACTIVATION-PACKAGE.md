# Highwater Capital — Independent Acquisition Activation Package

**Date:** 2026-11-30 (supersedes RHP-default receiving proposal)  
**Production deploy (gated site):** `dpl_5kSB7ZPRAca9bDCy7LxEjZpqM14r` (`e8a3b55`)  
**Status:** Engineering preparation — **NOT activated**  
**Advertising budget:** $0  
**Turnstile:** remains required  

---

## Definitive architecture

| Layer | Role |
|---|---|
| **A. Highwater Capital** | Independent educational lead generation & marketing |
| **B. ALTUS** | Central CRM, analytics, workflows — **all Highwater leads stay here** |
| **C. Automated communications** | Educational nurture / transactional mail — consent-gated |
| **D. External agency distribution** | **Disabled by default** — founder-authorized only |
| **E. Regulated insurance/annuity services** | Future, separate authorization — not default |

**No external agency is the default recipient.**

---

## Campaign identity (use existing)

| Field | Value |
|---|---|
| Organization | `altus` |
| Organization UUID | `8a052a6e-50f2-4392-b309-c774c92a1d9e` |
| Campaign | `retirement-opportunity` |
| Campaign UUID | `2f3c71dc-0e03-417c-a9e6-661b446bf29c` |
| Assessment | `retirement-opportunity-v2` |
| Historical leads | **11** — preserve; do not transfer |
| Distribution default | Unassigned / held — external distribution off |

Preserve separately authorized RHP life campaign `rhp-insurance/fl-life-consultations` (`476fe41f-…`) with its own branding/disclosures. Do **not** create an RHP retirement receiving campaign for Highwater leads.

---

## A — Independent Highwater educational lead collection

**Outstanding before public enable**

1. Counsel review of new public disclaimer + intro copy (draft in product — **not** marked approved)  
2. Finalize `highwater-public-consent-v2.1`  
3. Set `HIGHWATER_LEGAL_DOCUMENTS_STATUS=approved` only after genuine counsel approval  
4. Append allowlist: `altus/retirement-opportunity` **without removing** `rhp-insurance/fl-life-consultations`  
5. Last: `NEXT_PUBLIC_HIGHWATER_RETIREMENT_ASSESSMENT_ENABLED=true`  
6. Optional: constrain eligible states if counsel requires  

**Do not** disable Turnstile. **Do not** fabricate legal approval.

---

## B — Internal ALTUS lead management

- Owning org: ALTUS  
- Tags: `retirement_assessment_completed`, `consultation_requested` / `callback_requested` / `education_requested`, engagement tags  
- `consultation_booked` only after confirmed reservation  
- Filters/dashboard: next step, nurture, unassigned, state, objective, attribution  
- Manual external assignment: future founder-controlled only  

---

## C — Automated educational communications

- Workflow: `HIGHWATER_EDUCATION_NURTURE_V1` (Day 0–30 + monthly placeholder)  
- Requires marketing consent for email; SMS only with SMS consent  
- Provider: `COMMUNICATION_PROVIDER=synthetic` until founder configures a real adapter  
- Remaining setup: email provider, SPF/DKIM/DMARC, unsubscribe, SMS STOP, sender identity  
- No live customer sends during synthetic testing  

---

## D — Future external agency distribution

- Default: off  
- Requires explicit founder authorization, data-sharing consent, receiving-agency agreements  
- Not part of initial Highwater enable  

---

## E — Future regulated insurance / annuity services

- Separate licensing, appointments, training, consent, and campaign allowlisting  
- Life Approval C does not authorize retirement/annuity solicitation  
- Partner pages (e.g. `/partners/rhp-insurance`) may remain for authorized partner campaigns only  

---

## Exact env changes (activation only — after written approval)

```
ALTUS_PUBLIC_LAUNCH_CAMPAIGN_ALLOWLIST=rhp-insurance/fl-life-consultations,altus/retirement-opportunity
HIGHWATER_LEGAL_DOCUMENTS_STATUS=approved          # counsel only
# consent / enable last:
NEXT_PUBLIC_HIGHWATER_RETIREMENT_ASSESSMENT_ENABLED=true
```

Keep Turnstile real keys. Keep Ads budget $0. Keep `ALLOW_LIVE_AD_PUBLISH=false` unless separately authorized.

---

## Rollback intake

```
ALTUS_PUBLIC_LAUNCH_CAMPAIGN_ALLOWLIST=rhp-insurance/fl-life-consultations
NEXT_PUBLIC_HIGHWATER_RETIREMENT_ASSESSMENT_ENABLED=false
```

Full site rollback: `dpl_633bAiSqcg2ArDAvKmWdkY82GVXm`

---

## Founder sign-off (activation)

- Independent Highwater lead collection authorized: Yes / No  
- ALTUS retains all leads (no default external agency): Yes / No  
- Counsel disclaimer/consent approved: Yes / No  
- Allowlist append (life preserved): Yes / No  
- Enable public assessment flag: Yes / No  
- Live email/SMS authorized: Yes / No / Later (synthetic only)  
- Ads budget remains $0: Yes  

Founder: _______________ Date: _______________
