# Highwater Capital — Retirement Opportunity v3 + Homepage Journey Removal

**Date:** 2026-11-30  
**Scope:** Active assessment upgrade to `retirement-opportunity-v3` (24 progressive questions + Q25 calendar) and removal of the homepage “How it works” journey section.  
**Intake activation:** Not authorized — production enable flags remain unchanged.

## Homepage order (verified locally)

1. Navigation  
2. Cinematic hero  
3. Free retirement assessment (`#retirement-quiz`)  
4. Retirement priority cards  
5. Illustrative calculator  
6. Educational resources  
7. FAQ  
8. Final CTA  
9. Footer  

**Removed:** entire “How it works / Your retirement journey, simplified” section (component deleted; no anchors remain).

Local DOM check (`?site=highwater`): `hasHow === false`; section order matches the list above. Screenshots under `screenshots/`.

## Assessment v3

- Definition: `src/application/retirement/retirementOpportunityV3.ts`
- Active key: `retirement-opportunity-v3` via `ACTIVE_RETIREMENT_ASSESSMENT`
- Campaign stamp: `ensureDirectRetirementCampaign` → template keys `retirement-opportunity-v3`
- Engine includes `YOUR_PLAN` stage; Q25 `consultation_scheduler` stays a UI phase (not a card)
- Q25 UX: after contact, calendar-first; callback / educational resources remain secondary
- Asset band scoring: v3 labels added alongside historical v1/v2 keys (no rewrite of past leads)
- LEGACY maps to accumulation branch (same matrix as GROW/PROTECT)

## Tests

- `retirementOpportunityV3.test.ts`
- `retirementBranchAcceptance.test.ts` (v3 paths → CRM)
- `retirementOpportunityV2.test.ts` (historical definition isolation)
- Direct / campaign assessment entry tests updated for v3 + legal stubs

## Production gate (unchanged)

- Do **not** set `NEXT_PUBLIC_HIGHWATER_RETIREMENT_ASSESSMENT_ENABLED`
- Do **not** mark legal/consent approved without genuine counsel + founder auth
- Leads remain ALTUS-held; no external distribution / Ads budget changes

## Deploy

Gated production deploy completed — flags unchanged (no `NEXT_PUBLIC_HIGHWATER_RETIREMENT_ASSESSMENT_ENABLED`, no `HIGHWATER_LEGAL_DOCUMENTS_STATUS`).

- **Deployment:** `dpl_B8LDEEvkwoSyu4YzoBEMK6gf7wHK`
- **Inspect:** https://vercel.com/griffinjr25-7517s-projects/altus/B8LDEEvkwoSyu4YzoBEMK6gf7wHK
- **Aliased:** https://app.highwaterctl.com (www marketing host serves same project)

### Post-deploy public checks (www.highwaterctl.com)

- “How it works” / journey copy: **0** matches
- Section markers present: quiz → priorities → calculator → resources → FAQ → final CTA
- `/assessment/retirement`: still **Coming soon / unavailable** (intake not activated)

## Follow-up (historical-read hardening)

From assessment map review: engine/prune/lead profile now resolve by stored `assessment_definition_id` / `quiz_version`; `assessmentVersionForDefinition` no longer remaps all retirement keys to active; new Retirement campaign launches default to `retirement-opportunity-v3`.
