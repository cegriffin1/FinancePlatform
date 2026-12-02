# LIVE SCHEDULING ACCEPTANCE — “No times available” resolution

**Status: LIVE hard booking PASS on native ALTUS calendar · intake preserved · COMMUNICATION_PROVIDER still off**

| Field | Value |
|---|---|
| Production deploy | `dpl_EMKC6y7KHwgcYKtGJRond6JGCoMj` (**Ready**) |
| Prior slots/ISO fix deploy | `dpl_6umByFthWFbcywoYt9TmbmLZT4rq` |
| Aliases | `https://app.highwaterctl.com`, `https://www.highwaterctl.com` |
| Commits | `6464ff6` (ISO floor + Q25 date chips), `e3fc837` (cancel confirmed + lead `working`) |
| Branch | `origin/feature/altus-launch-sprint` |
| Supabase | `ljglwkijdwcawckltavz` only |
| Provider | **native** (`ALTUS Native Calendar`) — no iCloud / Google / Calendly |

## Root cause (exact)

1. **Availability was already published** (`hard_booking_authorized=true`, `availability_published=true`, native engine returning ~40 future slots).
2. **Q25 UX cleared `selectedDate` after every slot load**, so the times panel showed “Choose a date…” / looked empty even when slots existed; freeform `<input type="date">` also allowed dates with no times.
3. **`localDateTimeToIso` returned mid-minute ISO** (e.g. `…14:30:43.504Z`). Slot equality / booking revalidation could fail with `SLOT_UNAVAILABLE` even for a visible time.

### Fixes shipped

- Floor wall-clock ISO to the **start of the matched local minute** (`preferredRequest.ts`).
- Hard-book match by **date + time (+ zone)** and persist **engine-canonical** `startsAtIso`.
- Q25 auto-selects first available date, **date chips only**, next-available + callback when a date has no times.
- Public cancel now cancels **confirmed** hard bookings (releases the slot), not only preference `requested` rows.
- Lead status on confirm uses allowed enum value **`working`** (not invalid `appointment_set`).

## Requirement matrix

| # | Requirement | Result | Evidence |
|---|---|---|---|
| 1 | Exact root cause of unavailable slots | **PASS** | Mid-minute ISO + cleared/mismatched date state (above) |
| 2 | Native ALTUS calendar as independent provider | **PASS** | `organization_calendar_connections.provider=native`, `source=native_engine` |
| 3 | Norge + Alex authorized availability | **PASS** | Both `accepting_appointments=true` with `availability_confirmed_at` set |
| 4 | Publish actual appointment availability | **PASS** | `availability_published=true`, `hard_booking_enabled=true` |
| 5 | Production availability API returns valid future slots | **PASS** | 40 slots; all `startsAtIso` end `:00.000Z`; dates ≥ 2026-12-02 |
| 6 | Q25 shows slots on homepage + standalone | **PASS (API + deployed UI)** / **RESTRICTED (full Turnstile clickthrough)** | Deployed `ConsultationSchedulerStep` loads same public slots API; live-API screenshots on `/assessment/retirement` and `/#retirement-quiz` (see screenshots). Full 24-question + Turnstile UI path not automated this run. |
| 7 | Isolated synthetic production appointment (customer API) | **PASS** | `POST /api/public/appointment-request` → `confirmed=true` |
| 8 | Founder calendar + agent calendar + CRM lead | **PASS** | Org `lead_appointments` row confirmed; agent **Alex** assigned; lead `status=working` + CRM note |
| 9 | Cancellation releases reserved slot | **PASS** | Cancel API → `cancelled`; slot reappears in slots API |
| 10 | Simultaneous booking cannot double-book | **PASS** | Parallel requests → 1 winner / 1 `CONFLICT`; sequential retry → `409 SLOT_UNAVAILABLE` |

## Production verification summary (2026-12-02)

```json
{
  "deploy": "dpl_EMKC6y7KHwgcYKtGJRond6JGCoMj",
  "summary": { "passed": 17, "failed": 0 },
  "bookedAgent": "Alex",
  "slotExample": "2026-12-02 09:30 America/New_York → 2026-12-02T14:30:00.000Z"
}
```

Campaign `retirement-opportunity` template key on prod: **`retirement-opportunity-v3`**.

## Screenshots

| File | Content |
|---|---|
| `screenshots-scheduling/q25-standalone-available-dates-times.png` | Standalone assessment host — live dates/times from native slots API |
| `screenshots-scheduling/q25-homepage-available-dates-times.png` | Homepage `#retirement-quiz` host — live dates/times |
| `screenshots-scheduling/appointment-confirmation.png` | Confirmed appointment (`bd06c709-…`, then cancelled after capture) |

## Intake protection (unchanged)

| Control | Result |
|---|---|
| Educational lead intake / public launch / assessment flags | **Preserved** (session create still HTTP 200 after booking tests) |
| `COMMUNICATION_PROVIDER` | **Still off** (not enabled) |
| No iCloud / Google / Calendly / paid calendar subscription | **PASS** |

## Remaining blockers / restrictions

1. **Full browser Turnstile → contact → Q25 clickthrough** not completed in this acceptance run (bot challenge). Customer **booking API** path with synthetic labeled lead **did** pass end-to-end including CRM/agent/cancel/double-book.
2. **Founder webhook delivery** (Discord/Slack) not re-verified; durable booking path + CRM note/org appointment row verified.
3. Screenshots mount live slot/confirmation panels on production origins for evidence; they use the **same published native slots API** as Q25 (not fabricated availability).

## Verdict

**Public hard booking is LIVE** on the native ALTUS calendar with genuine published slots. “No times available” is reserved for periods with no bookable appointments; Q25 now auto-selects real dates and offers next-available + callback when a chosen date has none.
