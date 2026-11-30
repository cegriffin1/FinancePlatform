# Highwater Capital — V3 Visibility, Educational Demo & Hardening

**Date:** 2026-11-30  
**Prior gated deploy:** `dpl_B8LDEEvkwoSyu4YzoBEMK6gf7wHK`  
**Active definition:** `retirement-opportunity-v3`

## Production deployment

| Item | Value |
|------|--------|
| Production URL | https://www.highwaterctl.com |
| Assessment anchor | https://www.highwaterctl.com/#retirement-quiz |
| Standalone | https://www.highwaterctl.com/assessment/retirement |
| Founder preview (auth) | https://app.highwaterctl.com/app/founder/retirement-preview |
| Rollback | prior Ready deploy `dpl_B8LDEEvkwoSyu4YzoBEMK6gf7wHK` |
| New deploy ID | `dpl_2fV3UAYjGpFwBXCAZLwsQmxWS4Mg` |
| Git commit | `67cd419` (build fix) / `dbf33e2` (feature) |
| Rollback | `dpl_B8LDEEvkwoSyu4YzoBEMK6gf7wHK` |
| Inspect | https://vercel.com/griffinjr25-7517s-projects/altus/2fV3UAYjGpFwBXCAZLwsQmxWS4Mg |

## What changed

### Visibility vs intake (independent)

- **Visible by default** — interactive `retirement-opportunity-v3` on homepage and standalone.
- **Live intake still gated** — `NEXT_PUBLIC_HIGHWATER_RETIREMENT_ASSESSMENT_ENABLED` unset; no CRM leads from public demo.
- Optional hard-hide: `NEXT_PUBLIC_HIGHWATER_RETIREMENT_ASSESSMENT_VISIBLE=false`.

### Educational demonstration mode

- Banner: “Explore our retirement assessment. This educational preview does not save your answers or schedule appointments.”
- Memory-only answers (no sessionStorage / no API session / no leads).
- Auto-starts Question 1 under the hero.
- Q25 calendar: illustrative sample times, not bookable; resources CTA available.
- No contact PII collection in demo.

### Historical version mapping (included)

- Engine / prune / CRM profile resolve by stored definition id.
- Session version stamp does not force all retirement keys → active.
- New Retirement campaigns default to `retirement-opportunity-v3`.

## Assessment verification

- Q1 age range selectable under hero (screenshot `screenshots/05-q1-educational-demo.png`).
- How it works remains removed.
- Homepage order unchanged: nav → hero → assessment → priorities → calculator → resources → FAQ → CTA → footer.

## Founder testing

1. Sign in at https://app.highwaterctl.com/login  
2. Open https://app.highwaterctl.com/app/founder/retirement-preview  
3. Production path = educational walkthrough (no genuine leads).  
4. Synthetic CRM/booking: Vercel Preview + `ALTUS_FOUNDER_ASSESSMENT_PREVIEW=true` + `ALTUS_DATA_MODE=simulation`.

## Calendar readiness

| Item | Status |
|------|--------|
| Availability source | Server `listConsultationSlots` + busy filter (ET preferred windows) — **not** iCloud sync |
| Live booking | **BLOCKED** until intake + allowlist + compliance authorized |
| Demo calendar | Illustrative only — **READY** |
| Double-booking prevention | Server revalidation on confirm (live path) — **READY** when live |
| Appointment-request fallback | Preserved for live path — **READY** when live |

## Launch readiness

| Area | Classification |
|------|----------------|
| Website / nav / branding | READY |
| Assessment v3 UI (demo) | READY |
| Historical version mapping | READY |
| CRM / opportunity scoring (code) | READY |
| Marketing attribution (code) | READY |
| Genuine lead collection | BLOCKED — enable flag + legal/consent + allowlist |
| Appointment booking | BLOCKED — same + verified availability |
| Automated email/SMS | BLOCKED — provider authorization |
| External distribution | BLOCKED — remains disabled |
| Legal / consent approval | BLOCKED — no fabricated approvals |

## Activation (when founder authorizes — not this deploy)

1. Genuine counsel approval of Privacy / Terms / consent copy; set `HIGHWATER_LEGAL_DOCUMENTS_STATUS` / consent flags per existing gates.  
2. Allowlist `altus/retirement-opportunity` (UUID `2f3c71dc-0e03-417c-a9e6-661b446bf29c`); preserve RHP life campaign.  
3. Set `NEXT_PUBLIC_HIGHWATER_RETIREMENT_ASSESSMENT_ENABLED=true`.  
4. Redeploy. Demo banner disappears; same embed becomes live intake.  
5. Verify Turnstile, lead → ALTUS CRM, founder alert, no external distribution.

## Screenshots

- `screenshots/01-home-desktop-hero.png`
- `screenshots/05-q1-educational-demo.png` — Q1 interactive educational preview
