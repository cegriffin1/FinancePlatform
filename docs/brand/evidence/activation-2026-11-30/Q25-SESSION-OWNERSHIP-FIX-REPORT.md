# Q25 Lead Session Mismatch — Production Fix

**Status: FIXED and deployed · customer booking ownership PASS · intake preserved**

| Field | Value |
|---|---|
| Production deploy | `dpl_9vUXf76qzHyvZGPk7SdbApM87zYf` (**Ready**) |
| Commit | `dec31be` |
| Aliases | `https://app.highwaterctl.com`, `https://www.highwaterctl.com` |
| Branch | `origin/feature/altus-launch-sprint` |

## Exact root cause

Contact submit reused an **existing CRM lead matched by email (+ campaign)** from a **prior assessment session**, then Q25 called `POST /api/public/appointment-request` with:

- current `sessionId` / `resumeToken`
- **old** `leadId` whose `assessment_session_id` pointed at a different session

The booking route correctly rejected ownership:

`Lead does not belong to this session.` (`403 FORBIDDEN`)

Two contributing paths:

1. Durable email+org short-circuit in `leadPipeline` returned a foreign-session lead and **did not** bind `session.lead_id`.
2. Sim/identity `DUPLICATE_SUBMISSION` (same email + campaign) returned that lead even when the authorized session did not own it.

Availability display was already healthy; this was a **lead↔session association** defect, not an empty calendar.

## Permanent fix

### Lead creation (`leadPipeline.ts`)

- Idempotent only for the **authorized session** (`session.lead_id` or `assessment_session_id = session.id`).
- Same email on a **new** session creates a **new session-scoped lead** (retry-safe; no foreign reuse).
- Identity `DUPLICATE_SUBMISSION` only short-circuits when `session.lead_id` already matches.

### Booking (`appointment-request/route.ts`)

- Resolve authoritative lead from the authorized session before book/cancel.
- Reject client `leadId` that is not owned by that session.
- Customer-facing errors (no raw “Lead does not belong…”).
- Still does **not** trust arbitrary lead IDs, weaken RLS, or skip Turnstile.

### UX (`RetirementAssessmentExperience.tsx`)

- Friendly booking failure copy + callback / resources recovery (no false confirmation).

## Changed files

- `src/application/growth/leadPipeline.ts`
- `src/application/growth/session-lead-ownership.test.ts` (new)
- `src/app/api/public/appointment-request/route.ts`
- `src/app/api/public/retirement-next-step/route.ts`
- `src/components/assessment/RetirementAssessmentExperience.tsx`

## Tests

| Suite | Result |
|---|---|
| `session-lead-ownership.test.ts` | **PASS** |
| `production-foundation.test.ts` | **PASS** |
| `appointment-request.test.ts` | **PASS** |
| `calendar-booking.test.ts` | **PASS** |

## Production verification (`www` + `app`)

14/14 checks passed against deploy `dpl_9vUXf76qzHyvZGPk7SdbApM87zYf`:

- Owned-session hard book → confirmed (agent Alex)
- CRM lead `working` + `assessment_session_id` bound
- Foreign session using original lead ID → **403 friendly FORBIDDEN**
- Same email, second session-scoped lead → books successfully
- Duplicate slot → 409
- Cancel releases availability
- Intake session create **200** on www and app

Synthetic emails used `*@example.invalid` / OpsTEST labeling.

## Safeguards preserved

- Genuine intake still open
- No COMMUNICATION_PROVIDER / customer email-SMS automation
- RHP life campaign untouched
- No paid calendar services
- Ownership validation retained (strengthened, not bypassed)

## Remaining restriction

Full browser Turnstile → Q1–Q25 clickthrough was not re-automated in this patch; ownership + booking APIs and CRM/calendar linkage were verified in production with session-bound synthetic leads. Please re-run one manual customer pass on www and `/assessment/retirement` after deploy.

## Verdict

Confirmed public scheduling is **operational again for session-owned leads**. The “Lead does not belong to this session” failure mode for email-reused journeys is fixed.
