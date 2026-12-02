# SCHEDULING ACTIVATION REPORT — Highwater native consultation booking

**Status: LIVE hard booking PASS · agent assignment PASS · intake preserved PASS**

| Field | Value |
|---|---|
| Production alias | `https://app.highwaterctl.com` |
| Production deploy (alias) | `dpl_7pkZi3k5VYSXUBpmb4jS3wbFXJPt` (Ready) |
| Intentional CLI deploy | `dpl_8fTR8a5M3yXtUXEKZr6pA2zJp8BF` (Ready; superseded on alias by follow-on Ready deploy of same tip) |
| Git tip deployed | `25c4263` (`5fd96ae` + tiny build fixes `dcff711`, `25c4263`) |
| Branch | `origin/feature/altus-launch-sprint` |
| Supabase ref | `ljglwkijdwcawckltavz` only (staging refused) |
| Migration applied | `20261201190000_consultation_agents.sql` via `supabase db query --remote=ljglwkijdwcawckltavz` |
| Activation script | dry-run then `ALTUS_PROD_SCHEDULING_CONFIRM=YES ALTUS_PROD_SCHEDULING_PUBLISH=YES` |

## Category results

| Category | Result | Evidence |
|---|---|---|
| Code deploy includes scheduling activation | **PASS** | Pre-deploy alias was `dpl_DUkgjFwLzVoGjXFbW6igypriyCpB` (agent onboarding / `9342583`). Deployed clean worktree of `25c4263` (`5fd96ae`+) with `vercel deploy --prod`. Alias Ready on `app.highwaterctl.com`. |
| `ALTUS_APPOINTMENT_HARD_BOOKING_ENABLED` | **PASS** | Production env set/overridden to boolean `true` (Config). Verified boolean-only via `vercel env run`. |
| `consultation_agents` migration | **PASS** | Table missing (`PGRST205`) → applied SQL → `to_regclass` = `consultation_agents`; schema_migrations version `20261201190000` recorded. |
| Calendar settings publish + hard booking | **PASS** | Execute report: `hard_booking_enabled: true`, `availability_published: true`, `min_notice_minutes: 120`. |
| Native calendar connection | **PASS** | Execute report: native provider upserted (`provider: native`). |
| Norge + Alex consultation agents | **PASS** | Both upserted accepting + `availability_confirmed_at` set. IDs: Norge `471968dc-…`, Alex `1b5b0577-…`. |
| Public slots | **PASS** | GET `/api/public/appointment-slots?organizationSlug=altus&durationMinutes=30&timeZone=America/New_York` → `slots_len=40`, `hard_booking_authorized=true`, `availability_published=true`. |
| Assessment session | **PASS** | POST `/api/public/assessment-session` for `altus/retirement-opportunity` → HTTP **200** before and after booking tests. |
| Synthetic hard book | **PASS** | Synthetic lead `*@example.invalid` / `OpsTEST` / `test_inquiry` + `exclude_from_conversion_reporting` → appointment-request confirmed (`status=confirmed`). |
| Agent assignment | **PASS** | `lead_appointments.agent_name=Alex`, `agent_id` profile prefix `767998f9` matches Alex consultation_agents row. |
| CRM note / activity | **PASS** | After hard book: `crm_notes` count ≥1, `activities` count ≥1 on synthetic lead. |
| Double-book conflict | **PASS** | Second session/lead same slot → HTTP **409** `SLOT_UNAVAILABLE` (“Selected time is no longer available.”). |
| Cancel | **PASS** | Synthetic confirmed rows cancelled via service-role update mirroring `cancelHardBookedAppointment` (`status=cancelled`). |
| RHP life page | **PASS** | `/partners/rhp-insurance/life-insurance` HTTP **200**. |
| Live lead intake preserved | **PASS** | Educational/consent/assessment/allowlist/launch flags left enabled; assessment-session remained 200 throughout. |
| Customer email/SMS provider | **PASS** | `COMMUNICATION_PROVIDER` remains **ABSENT**. |
| Ad budgets / purchases | **PASS** | Not attempted; `ALLOW_LIVE_AD_PUBLISH=false`. |

## Intake protection (must remain enabled)

| Flag / control | Observed (boolean / presence) | Result |
|---|---|---|
| `HIGHWATER_EDUCATIONAL_LEAD_INTAKE_AUTHORIZED` | `true` | **PASS** |
| `HIGHWATER_PUBLIC_CONSENT_AUTHORIZED` | `true` | **PASS** |
| `HIGHWATER_PUBLIC_LAUNCH` | `open` | **PASS** |
| `NEXT_PUBLIC_HIGHWATER_RETIREMENT_ASSESSMENT_ENABLED` | `true` | **PASS** |
| `ALTUS_PUBLIC_LAUNCH_CAMPAIGN_ALLOWLIST` | includes `altus/retirement-opportunity` | **PASS** |
| `ALLOW_LIVE_AD_PUBLISH` | `false` | **PASS** |
| `COMMUNICATION_PROVIDER` | absent | **PASS** |
| `ALTUS_APPOINTMENT_HARD_BOOKING_ENABLED` | `true` | **PASS** |

## Activation execute snapshot

```json
{
  "mode": "EXECUTE",
  "publish_requested": true,
  "calendar_settings": {
    "action": "upserted",
    "hard_booking_enabled": true,
    "availability_published": true,
    "min_notice_minutes": 120
  },
  "native_connection": { "action": "upserted", "provider": "native" },
  "agents": {
    "norge@rhpinsurance.com": { "ok": true, "accepting": true },
    "amars.financial@gmail.com": { "ok": true, "accepting": true }
  },
  "intake_smoke": { "status": 200, "ok": true }
}
```

## Verification snapshots (synthetic labeled)

| Check | Result |
|---|---|
| Slots sample count | **40** |
| Hard booking authorized | **true** |
| Assessment-session | **200** |
| Hard book confirmed | **yes** (`confirmed: true`) |
| Assigned agent | **Alex** (`767998f9…`) |
| Conflict on same slot | **409 SLOT_UNAVAILABLE** |
| Cancel | **cancelled** |
| RHP life | **200** |
| Assessment-session post | **200** |

## Tiny fix commits required for deploy

Production `next build` initially failed on `5fd96ae`. Shipped only:

1. `dcff711` — `prefer-const` in `ConsultationAgentService`
2. `25c4263` — PromiseLike `.catch` typing in `AppointmentBookingService` + missing `message` state in `CalendarWorkspace`

## Remains intentionally disabled / out of scope

- `COMMUNICATION_PROVIDER` / automated customer email or SMS
- Live ad publish / budget increases / purchases
- iCloud calendar requirement (native path only)
- Claiming agent invite inbox delivery (separate onboarding restriction)

## Remaining blockers

| Item | Severity | Notes |
|---|---|---|
| None for native hard-booking go-live | — | Public hard booking is LIVE for ALTUS with published availability and Norge/Alex assignment. |
| Agent login email delivery | **RESTRICTED** (pre-existing) | See `AGENT-ONBOARDING-REPORT.md` — inbox delivery still not independently verified; does not block public booking path. |
| Slot `startsAtIso` sub-second residue | **RESTRICTED** (cosmetic/ops) | Public slots returned timestamps with non-zero milliseconds (e.g. `…43.504Z`) while `date`/`time` remain clean; booking with `preferredDate`/`preferredTime` succeeded. Optional follow-up to normalize ISO seconds. |

## Safeguards observed

- Staging Supabase ref refused
- Secrets/tokens/passwords not printed
- Temp production env files pulled outside the repo and deleted after this report
- No COMMUNICATION_PROVIDER enablement
- No ad budget or purchase actions
