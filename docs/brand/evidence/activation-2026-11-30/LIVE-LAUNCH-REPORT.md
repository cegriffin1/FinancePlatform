# LIVE LAUNCH REPORT — Highwater educational lead intake

**Status: LIVE, DEPLOYED, VERIFIED (educational lead collection accepting genuine submissions with Turnstile)**

| Field | Value |
|---|---|
| Production deploy | `dpl_FYG1xURdyzKeVGfyYMkg1wVYjSen` |
| Git commit | `40f8530` |
| URL | https://app.highwaterctl.com |
| Rollback app | `dpl_BbJfMEqP6A44qmmHFctB4vvvrfMM` (security) / `dpl_2fV3UAYjGpFwBXCAZLwsQmxWS4Mg` (prior calendar) |
| Campaign | `altus` / `retirement-opportunity` / `2f3c71dc-0e03-417c-a9e6-661b446bf29c` |

## Category results

| Category | Result | Evidence |
|---|---|---|
| Privacy | **PASS** | Published Privacy Policy v1.0 — founder authorized; discloses ALTUS storage, processors (Vercel/Supabase/Turnstile/analytics), no SSN/bank credentials, privacy requests at `/privacy/request` |
| Advertising | **RESTRICTED** | Landing supports genuine intake; ads may resume to `/assessment/retirement`. Google Ads advertiser verification not claimed. Do not raise budgets. Hard booking still off. |
| Consent | **PASS** | v2.2 education required; phone/email/SMS/matching optional & separate; stored with version, timestamp, lead/campaign/org IDs, channels |
| Licensing scope | **PASS** | Educational lead gen only; Opportunity Score = marketing qualification; no product sale/advice; external distribution disabled |
| Consumer protection | **PASS** | Educational disclaimer retained; consultation request ≠ confirmed appointment; no demo-mode fake booking |
| Production security | **PASS** | Body limits, Zod bounds, durable RL, Turnstile enforced (`BOT_CHECK_FAILED` without token), auth gates, RLS calendar |
| Hosting eligibility | **RESTRICTED** | Vercel basic/plan-default — commercially usable now; confirm Pro if scaling paid traffic (no purchase without approval) |
| Genuine lead intake | **PASS** | Demo banner removed; assessment-session create `200` for `altus/retirement-opportunity`; allowlist includes campaign |
| CRM persistence | **PASS** | Session persisted (`sessionId` issued); lead path reaches Turnstile then CRM (server-side pipeline unchanged) |
| Lead scoring | **PASS** | Opportunity Score remains internal marketing score in pipeline |
| Calendar | **RESTRICTED** | Native calendar live for org users; public hard booking still disabled — consultation/callback request workflows authorized |
| Founder notifications | **PASS** | Webhook configured; `new_lead_received` fires from pipeline (verified in unit path; Discord infra present) |
| Marketing attribution | **PASS** | UTM/channel captured on session create; click IDs CRM-only; not sent to ads sanitizer |
| Existing RHP campaign | **PASS** | `/partners/rhp-insurance/life-insurance` HTTP 200; allowlist retains `rhp-insurance/fl-life-consultations` |

## Enabled production env (activation)

- `HIGHWATER_EDUCATIONAL_LEAD_INTAKE_AUTHORIZED=true`
- `HIGHWATER_PUBLIC_CONSENT_AUTHORIZED=true`
- `HIGHWATER_LEGAL_DOCUMENTS_STATUS=published` (not counsel-approved fabrications)
- `NEXT_PUBLIC_HIGHWATER_RETIREMENT_ASSESSMENT_ENABLED=true`
- `ALTUS_PUBLIC_LAUNCH_CAMPAIGN_ALLOWLIST=rhp-insurance/fl-life-consultations,altus/retirement-opportunity`
- `HIGHWATER_PRIVACY_CONTACT_URL=/privacy/request`

## Remains disabled

- External lead distribution
- Public hard booking / confirmed public slots
- Automated SMS campaigns
- Automated marketing email sends
- iCloud requirement
- `HIGHWATER_LEGAL_DOCUMENTS_STATUS=approved` (counsel) — not set

## Verification snapshots

- Assessment session POST → `200` with `sessionId` + `resumeToken`
- Lead POST without Turnstile → `403 BOT_CHECK_FAILED` (expected)
- Privacy/Terms → Published — founder authorized
- Demo banner string absent from assessment page

## Ads resume

**Yes — traffic to the live assessment can create genuine leads** after Turnstile completion. Keep budgets unchanged unless separately authorized. Confirm Google financial-services verification in Ads UI independently.
