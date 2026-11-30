# Retirement Opportunity Assessment — Restore & Implementation Report

**Date:** 2026-11-30  
**Constraint:** Engineering complete and staging-testable — **not** production-activated for retirement lead collection  
**Preserved:** Live Highwater branding deploy `dpl_633bAiSqcg2ArDAvKmWdkY82GVXm` / `f4438e5`; authorized RHP FL life campaign

---

## Verdict

The original **20-question retirement assessment** is restored as the **primary Highwater customer acquisition journey** (definition v2 + UI + CRM sections + Turnstile on submit + funnel analytics).  

**Public production retirement/annuity lead collection remains gated** (allowlist + legal/consent gates). Do not activate without explicit founder authorization.

---

## Exact routes & components

| Item | Path |
|---|---|
| Public assessment route | `/assessment/retirement` |
| Homepage primary CTA | `/` → `Start My Free Retirement Assessment` → `/assessment/retirement` |
| Definition (historical) | `src/application/retirement/assessmentDefinition.ts` → `RETIREMENT_OPPORTUNITY_V1` |
| Definition (active) | `src/application/retirement/retirementOpportunityV2.ts` → `RETIREMENT_OPPORTUNITY_V2` (`key: retirement-opportunity-v2`, `parent_key: retirement-opportunity-v1`) |
| Engine | `src/application/retirement/RetirementAssessmentEngine.ts` |
| Stale-branch prune | `src/application/retirement/pruneStaleBranchAnswers.ts` |
| UI | `src/components/assessment/RetirementAssessmentExperience.tsx` |
| Campaign router | `src/components/campaigns/PublicCampaignExperience.tsx` (`forceRetirement` / retirement template) |
| Homepage wiring | `src/components/highwater/HighwaterHomePage.tsx` |
| Direct campaign stamp | `ensureDirectRetirementCampaign()` → v2 keys, Highwater branding |
| Session API | `POST/PATCH/GET /api/public/assessment-session` |
| Lead API | `POST /api/public/leads` (**server Turnstile enforced**) |
| Appointment APIs | `/api/public/appointment-slots`, `/api/public/appointment-request`, `/api/public/appointment-ics` |
| CRM lead detail | `src/app/app/leads/[id]/page.tsx` — **Retirement assessment** grouped sections |
| First-party funnel | `trackAssessmentFunnelEvent` in `src/lib/acquisition/analytics.ts` |

---

## Assessment structure (v2)

| # | Key | Notes |
|---|---|---|
| Q1 | `state` | State of residence (searchable) |
| Q2 | `age_range` | Prefer not to answer available |
| Q3 | `employment` | |
| Q4 | `retirement_timing` | |
| Q5 | `marital_status` | Prefer not available |
| Q6 | `total_retirement_assets` | Non-overlapping bands |
| Q7 | `repositionable_assets` | Non-overlapping bands |
| Q8 | `asset_location` | Multi-select |
| Q9 | `employer_assets` | |
| Q10 | `existing_annuity` | |
| Q11 | `liquidity_timeline` | |
| Q12 | `primary_objective` | GROW / INCOME / PROTECT / BALANCE / LEGACY |
| Q13–Q16 | Conditional branch | Growth/Protection vs Income vs Balance mix; Legacy skips branch |
| Q17–Q19 | Sliders 1–10 | Inflation / liquidity / legacy — untouched defaults not submitted |
| Q20 | Consultation scheduler | UI phase after contact (not a card row) |

Healthcare and subsequent archived questions remain in `RETIREMENT_OPPORTUNITY_ARCHIVED_QUESTIONS` — not on the active path. Historical v1 responses are not overwritten.

Progress uses **applicable path length** (e.g. “1 of 15” before branch; expands after objective). Contact + Q20 scheduler sit after the card path.

---

## Persistence mechanism

1. **Anonymous draft:** `sessionStorage` key `altus-assessment:{org}:{campaign}` (answers/phase/session) — no CRM lead until contact+consent.  
2. **Durable session:** `/api/public/assessment-session` creates opaque `resumeToken`; answers via `persistAnswer`; objective change **prunes stale branch answers**.  
3. **CRM lead:** `/api/public/leads` after required education consent + Turnstile (when required) + session auth → durable lead with full `assessment_answers`, attribution, consent flags.  
4. **Appointment:** Q20 scheduler uses slots/busy-block validation; preference/booking APIs; ICS download; honest “request vs confirmed” messaging.  
5. **Analytics:** First-party `altus_funnel_*` dataLayer events (ids only). GA4 `generate_lead` / `appointment_booked` only for non-test inquiries after consent. **No financial answers or PII to ad platforms.**

---

## Security / compliance changes

- Retirement contact submit now sends `turnstileToken`; `/api/public/leads` already server-verifies (gap closed on UI).  
- Staging synthetic default allowlist includes `altus/retirement-opportunity` **for staging synthetic testing only**.  
- Production activation still requires: allowlist entry, `HIGHWATER_PUBLIC_LAUNCH`, counsel-approved `HIGHWATER_LEGAL_DOCUMENTS_STATUS`, consent flags — **not set by this work**.  
- Life campaign traffic unchanged; discovery quiz demoted to secondary interest path and still life-only for intake.

---

## Tests run

```
npx tsc --noEmit                          → exit 0
vitest: retirementOpportunityV2, pruneStaleBranchAnswers,
        stagingSyntheticIntake, production-foundation,
        customer-journey-qa, retirement-crm → pass
```

Test fixtures stub `HIGHWATER_LEGAL_DOCUMENTS_STATUS=approved` **for unit tests only** — does not approve production legal docs.

---

## Evidence screenshots

`docs/brand/evidence/retirement-assessment-restore-2026-11-30/screenshots/`

| File | Content |
|---|---|
| `00-homepage-cta-desktop.png` | Hero CTA → Retirement Assessment; 4-photo slideshow preserved |
| `00-assessment-intro.png` | Assessment intro (Highwater theme) |
| `01-state-selection.png` | Q1 state |
| `03-asset-locations.png` | Multi-select asset locations |
| `02-primary-objective.png` | Q12 Growth/Income/Protection/Balance/Legacy |
| `04-slider.png` | Interactive 1–10 slider (Continue disabled until interaction) |
| `05-contact-consent.png` | Contact + required education consent; optional marketing unchecked |
| `05b-contact-turnstile-enforced.png` | Server Turnstile rejection when keys/mode not configured |

Local open-gate simulation also exercised on `http://127.0.0.1:3055` with `?site=highwater`.

---

## Remaining production activation requirements

1. Founder authorization to add `altus/retirement-opportunity` (or chosen campaign) to production allowlist.  
2. Genuine counsel approval → `HIGHWATER_LEGAL_DOCUMENTS_STATUS=approved` (Highwater-owned path).  
3. Confirm Turnstile hostnames + keys for retirement submit surface.  
4. Staging synthetic E2E with real Turnstile + CRM screenshot in authenticated ALTUS (recommended before prod).  
5. **Do not** redirect life campaign URLs into retirement.  
6. **Do not** activate RHP retirement/annuity campaigns without separate licensing/consent flags.

---

## Rollback / coexistence

- Branding production release remains on `f4438e5` / `dpl_633bAiSqcg2ArDAvKmWdkY82GVXm`.  
- This implementation is local/branch engineering until separately deployed.  
- Authorized life intake URL remains `/c/rhp-insurance/fl-life-consultations`.
