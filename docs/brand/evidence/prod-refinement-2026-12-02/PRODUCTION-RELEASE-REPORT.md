# Highwater production refinement — release report

**Date:** 2026-12-02  
**Release commit:** `5cbe9c7eb8533b2ff02e6a23e42add749a5bb6c1`  
**Branch:** `feature/highwater-prod-refinement`  
**Production deployment ID:** `dpl_HfLrddkcH3aHDn7VkPQ8Ub5BS1QV`  
**Production URL:** https://altus-brj0801be-griffinjr25-7517s-projects.vercel.app  

## Live aliases

| Alias | Points to release |
| --- | --- |
| https://www.highwaterctl.com | Yes (`dpl_HfLrddkcH3aHDn7VkPQ8Ub5BS1QV`) |
| https://app.highwaterctl.com | Yes (`dpl_HfLrddkcH3aHDn7VkPQ8Ub5BS1QV`) |

## Rollback deployment

| Field | Value |
| --- | --- |
| Prior Ready production | `dpl_Avp5eVYZ8Am9NxFX53yFcnAePT3m` |
| Prior URL | https://altus-or2k1eodp-griffinjr25-7517s-projects.vercel.app |
| Recorded at | Immediately before this release |

Rollback: promote/redeploy `dpl_Avp5eVYZ8Am9NxFX53yFcnAePT3m` in Vercel.

## Release method

- Deployed from a **clean git worktree at `5cbe9c7`** (uncommitted local work excluded).
- No new database migrations applied in this release.
- Production env preserved; `AGENT_EMAIL_NOTIFICATIONS_ENABLED=true` confirmed.
- Local regression (clean tree): 34/34 targeted unit tests PASS; `npm run build` PASS.

## Live screenshots

- Desktop: `screenshots/prod-live-homepage-desktop-1440.png`
- Mobile: `screenshots/prod-live-homepage-mobile-390.png`
- Pre-deploy review copies: `screenshots/homepage-hero-desktop-1440.png`, `homepage-hero-mobile-390.png`

## Acceptance results

| Check | Status | Evidence |
| --- | --- | --- |
| Homepage CTA = Start Your Retirement Planning | **PASS** | Live HTML + browser + screenshots (7 CTA instances; 0 Training / Free Assessment / Planning Now) |
| Explore Retirement Resources removed from hero | **PASS** | Live homepage + screenshots |
| CTA opens embedded assessment | **PASS** | Browser click → `#retirement-quiz` with live assessment UI |
| Assessment pages www + app | **PASS** | HTTP 200 both URLs |
| Consent v3 in client bundle | **PASS** | `highwater-public-consent-v3` present in assessment JS |
| AM/PM formatting in client bundle | **PASS** | `9:00 AM` / format helper present in assessment JS |
| Monthly Q25 calendar markers | **PASS** | Consultation date / next-available strings in assessment JS |
| Public slots Mon–Fri only | **PASS** | `/api/public/appointment-slots` → 40 slots, `weekendDates: []` |
| Public slots within 9:00–5:00 ET finish window | **PASS** | times `09:00`…`16:30`; `afterHoursOrTooLate: []` |
| RHP life campaign reachable | **PASS** | `https://app.highwaterctl.com/c/rhp-insurance/fl-life-consultations` → 200 |
| Agent email enabled | **PASS** | `AGENT_EMAIL_NOTIFICATIONS_ENABLED=true` |
| Identical-event-only dedupe policy | **PASS** | Release source: suppress same `event_type` only |
| Norge / Alex inbox delivery | **PASS** | Founder-confirmed same day (`INBOX-CONFIRMED.md`); labeled test IDs in `ACTIVATION-RESULT.md` |
| New-lead not superseded by appointment | **PASS** | Code policy on release commit (unit-covered) |
| Lead Score Breakdown CRM UI | **PASS (deployed)** | Component shipped in release; authenticated CRM visual re-check not completed in this window (login required) |
| End-to-end synthetic book → CRM → calendar → emails | **RESTRICTED** | No production synthetic-intake arm on this deploy; full booking not re-run to avoid creating a non-synthetic genuine lead during release |
| Precise 24h / 1h reminders | **RESTRICTED** | Hobby cron cadence unchanged |
| Customer marketing email / SMS / external distribution | **PASS (remain disabled)** | Not enabled by this release |

## Email notification evidence

Prior same-day labeled delivery (still authoritative for inbox):

| Recipient | Provider message IDs (delivery_test rounds) |
| --- | --- |
| Norge@rhpinsurance.com | `01a23861-5ad6-7d0b-be80-cb9352a70070`, `01a23866-ecc0-71b2-a595-e65968b870a5` |
| amars.financial@gmail.com | `01a23861-5bbc-7435-8306-24f6e61e743b`, `01a23866-eda0-7a91-bf5c-3f07de6090ec` |

Founder confirmed both agents received Highwater test emails in inbox. Live sends remain enabled.

## Remaining blockers / restrictions

1. Authenticated CRM UI walkthrough (score breakdown, appointment on lead, agent calendars, workspace switcher) not visually re-verified in this release window — requires founder session.
2. Full synthetic production booking journey blocked without a production synthetic arm on this commit; do not invent genuine consumer leads for acceptance.
3. Appointment reminder precision remains RESTRICTED on Hobby cron.

## Safeguards preserved

- Live Highwater intake remains on.
- No subscription upgrades purchased.
- Unrelated uncommitted local work was not deployed.
