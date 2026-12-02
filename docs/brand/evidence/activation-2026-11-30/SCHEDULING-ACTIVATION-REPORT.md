# SCHEDULING ACTIVATION REPORT — Highwater Native Appointments

**Status: LIVE hard booking on app.highwaterctl.com · intake preserved · COMMUNICATION_PROVIDER still off**

| Field | Value |
|---|---|
| Production deploy | `dpl_7pkZi3k5VYSXUBpmb4jS3wbFXJPt` (**Ready**) |
| Production aliases | `https://app.highwaterctl.com` |
| Scheduling commits | `5fd96ae` (feature), `dcff711` / `25c4263` (build unblock) |
| Branch | `origin/feature/altus-launch-sprint` |
| Supabase ref | `ljglwkijdwcawckltavz` only |
| Migration | `20261201190000_consultation_agents.sql` applied (table + 2 RLS policies + `member_id` column; version recorded) |
| Activation script | dry-run then `ALTUS_PROD_SCHEDULING_CONFIRM=YES ALTUS_PROD_SCHEDULING_PUBLISH=YES` **EXECUTE** |
| Hard booking | **LIVE** (`hard_booking_authorized=true`, `availability_published=true`) |

## Intake protection (must remain enabled)

| Flag / control | Observed | Result |
|---|---|---|
| `HIGHWATER_EDUCATIONAL_LEAD_INTAKE_AUTHORIZED` | present / unchanged | **PASS** |
| `HIGHWATER_PUBLIC_CONSENT_AUTHORIZED` | present / unchanged | **PASS** |
| `HIGHWATER_PUBLIC_LAUNCH` | present / unchanged | **PASS** |
| `NEXT_PUBLIC_HIGHWATER_RETIREMENT_ASSESSMENT_ENABLED` | present / unchanged | **PASS** |
| `ALLOW_LIVE_AD_PUBLISH` | `false` | **PASS** |
| `COMMUNICATION_PROVIDER` | **not set** (customer email/SMS automation not enabled) | **PASS** |
| `ALTUS_APPOINTMENT_HARD_BOOKING_ENABLED` | `true` (production) | **PASS** |
| `POST /api/public/assessment-session` | HTTP **200** after activate + synth | **PASS** |
| RHP FL life page | HTTP **200** | **PASS** |

## Requirement matrix

| Requirement | Result | Evidence |
|---|---|---|
| Targeted vitest (calendar / preferred / appointment-request) | **PASS** | 16/16 after min-notice=120 + non-whitelist HH:MM expectations |
| Commit scheduling files only + push | **PASS** | `5fd96ae` (+ follow-up build fixes `dcff711`, `25c4263`) |
| Apply `consultation_agents` migration to prod | **PASS** | REST 200 on `consultation_agents`; `member_id` on blocks; 2 policies; schema_migrations `20261201190000` |
| Clean-worktree `vercel deploy --prod` (project `altus`) | **PASS** | `dpl_7pkZi3k5VYSXUBpmb4jS3wbFXJPt` Ready; aliased to `app.highwaterctl.com` |
| Set hard-booking env without flipping intake flags | **PASS** | `ALTUS_APPOINTMENT_HARD_BOOKING_ENABLED=true`; intake flags untouched; no `COMMUNICATION_PROVIDER` |
| Activate script dry-run → EXECUTE+PUBLISH | **PASS** | Settings upserted published+hard booking; native connection; Norge+Alex confirmed accepting |
| Public slots for `organizationSlug=altus` | **PASS** | 40 slots; `hard_booking_authorized=true`; `source=native_engine` |
| Synthetic confirmed booking + agent assignment | **PASS** | Confirmed appt assigned to **Norge** (Alex also available) |
| Double-book conflict rejected | **PASS** | Postgres `23505` on `lead_appointments_org_confirmed_slot_uidx` |
| Cancel / reschedule | **PASS** | Cancel → `cancelled`; reschedule insert on new slot → cleaned up |
| Founder durable alert | **RESTRICTED** | `ops_alert_events` has recent `appointment_confirmed` rows (app hard-book path). Service-role insert pipeline used for synth booking does **not** call `dispatchFounderAlert`; webhook delivery to Discord/Slack not independently verified this run |
| No ad budget / purchases | **PASS** | Not attempted |
| Secrets not printed | **PASS** | Temp Vercel env outside repo; deleted after report |

## Activation EXECUTE summary

```json
{
  "mode": "EXECUTE",
  "publish_requested": true,
  "organization_id": "8a052a6e-50f2-4392-b309-c774c92a1d9e",
  "calendar_settings": {
    "hard_booking_enabled": true,
    "availability_published": true,
    "min_notice_minutes": 120
  },
  "native_connection": { "provider": "native" },
  "agents": {
    "norge@rhpinsurance.com": { "ok": true, "accepting": true },
    "amars.financial@gmail.com": { "ok": true, "accepting": true }
  },
  "intake_smoke": { "status": 200, "ok": true }
}
```

## Synthetic verification summary

| Check | Result |
|---|---|
| Slots HTTP 200 + hard booking authorized | **PASS** |
| Synthetic lead (`test_inquiry` + `exclude_from_conversion_reporting`) | **PASS** |
| Confirmed appointment + agent Norge | **PASS** |
| Unique-slot conflict | **PASS** |
| Cancel | **PASS** |
| Reschedule alternate slot | **PASS** |
| Assessment session still 200 | **PASS** |
| RHP life page still 200 | **PASS** |
| Founder alert webhook delivery proof | **RESTRICTED** |

## Remaining blockers

1. **Founder alert webhook delivery** — durable `ops_alert_events` sink is present and contains `appointment_confirmed`, but end-to-end Discord/Slack delivery was not verified in this activation (Vercel webhook secret not readable from env pull).
2. **Public consumer lead→book path with Turnstile** — assessment session create works without Turnstile; full public lead completion + `appointment-request` through the UI path was not exercised end-to-end here (service-role labeled synthetic used for booking proof).
3. **Agent inbox / login readiness** — prior onboarding report still has invite email delivery **RESTRICTED** for Alex (and Norge inbox not independently re-verified). Does not block public hard booking.

## Intentionally still disabled

- `COMMUNICATION_PROVIDER` / automated customer email or SMS
- Live ad publish / budget increases
- Demo mode / stripping educational intake authorization
