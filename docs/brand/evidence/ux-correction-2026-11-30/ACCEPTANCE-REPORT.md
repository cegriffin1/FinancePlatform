# Highwater Capital — P0 UX Correction Acceptance

**Date:** 2026-11-30  
**Site:** https://www.highwaterctl.com  
**Baseline restored from:** `3be6e7d` (nav + quiz chrome)  
**Correction commits:** `e8cd111` → `d42f936` → `5c8e50a`  
**Prior live:** `dpl_62YyJchK4BDBrULTtyRMkcbS9D9Q` (`29e67ef`)

---

## Production

| Field | Value |
|---|---|
| Current production deploy | `dpl_CC6DKKk1nxAeEkHam8oyVSFGEqCj` (`5c8e50a`) |
| CTA contrast hotfix | `dpl_4uvzs6oqqd35L6Qg4iMAt7Jj52Ya` (`d42f936`) |
| Nav/quiz restore | `dpl_BAgyQPKsuoQ1ypzCBBn4uDNwSY5J` (`e8cd111`) |
| Rollback | `dpl_62YyJchK4BDBrULTtyRMkcbS9D9Q` or gated `dpl_BPUpPyQbMpT1BJaJC8nYrdNc4Ysk` |
| Intake activated | **No** |

---

## Confirmations

1. **Original navigation restored** — Home · Retirement · Annuities · Life Insurance · Resources · Agent Login (from `3be6e7d`), including mobile strip.
2. **Original quiz container restored visually** — `#retirement-quiz`, ivory band, white card, progress rail, “Not sure where to start?” hierarchy.
3. **Six-question logic replaced** — `retirement-opportunity-v2` via `RetirementAssessmentExperience` when enabled; gated educational card while closed.
4. **CTA readability** — shared `HwButton` uses important text utilities tied to Highwater CSS variables (`--hw-white`, `--hw-navy`, `--hw-ivory`) so labels no longer inherit `.hw-public` ink onto navy fills. Measured ratios (live): Agent Login / ivory CTAs ≈ **16.5:1**; navy primary ≈ **18.2:1**; hero secondary ivory-on-navy tint ≈ **16.5:1**.
5. **Unwanted sections remain removed** — no PRIMARY RETIREMENT placeholder; no LICENSED PARTNER card.
6. **RHP default provider copy remains removed** from Highwater-owned pages.
7. **Successful enhancements retained** — priorities, calculator, journey, resources, FAQ, premium footer, hero slideshow.
8. **Leads stay in ALTUS** — campaign `2f3c71dc-0e03-417c-a9e6-661b446bf29c` unchanged; external distribution off.
9. **No unauthorized intake** — enable flag unset; `/assessment/retirement` still gated; campaign path 404.

---

## Founder preview

Complete 20-question walkthrough inside the restored quiz container:

```
ALTUS_DATA_MODE=simulation
ALTUS_FOUNDER_ASSESSMENT_PREVIEW=true
NEXT_PUBLIC_HIGHWATER_RETIREMENT_ASSESSMENT_ENABLED=true
npm run dev
```

Open `/#retirement-quiz`. Do not set these on production without counsel + activation authorization.

Protected Vercel preview with the same env remains preferred for remote QA.

---

## Outstanding activation blockers

- Counsel approval → `HIGHWATER_LEGAL_DOCUMENTS_STATUS=approved` only if genuine  
- Consent `highwater-public-consent-v2.1` still draft-labeled  
- Allowlist append `altus/retirement-opportunity` (preserve life)  
- `NEXT_PUBLIC_HIGHWATER_RETIREMENT_ASSESSMENT_ENABLED=true` + redeploy  
- Explicit founder activation authorization  

Email/SMS remain synthetic until separately authorized.
