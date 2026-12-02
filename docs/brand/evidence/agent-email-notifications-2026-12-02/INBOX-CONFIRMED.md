# Agent email inbox confirmation — founder closeout

**Date:** 2026-12-02  
**Status:** PASS — founder-confirmed inbox delivery for both authorized agents.

## Authorized recipients

| Agent | Email | Inbox confirmation |
| --- | --- | --- |
| Norge | Norge@rhpinsurance.com | Confirmed by founder (direct agent confirmation) |
| Alex | amars.financial@gmail.com | Confirmed by founder (direct agent confirmation) |

## Production posture

- `AGENT_EMAIL_NOTIFICATIONS_ENABLED=true` — **keep enabled**
- Customer marketing email / SMS — **remain disabled**
- External lead distribution — **remain disabled**
- Historical failed-key outbox rows — **remain suppressed** (no backlog replay)
- Synthetic / labeled test leads — excluded from ordinary genuine notifications

## Notification coverage (production behavior)

| Event | Norge | Alex | Notes |
| --- | --- | --- | --- |
| New genuine Highwater lead | Yes | Yes | Must **not** be suppressed when an appointment is later confirmed |
| Appointment confirmed | Yes | Yes | |
| Callback requested | Yes | Yes | |
| Lead assigned | Assigned agent | Assigned agent | |
| Appointment cancelled | Assigned agent | Assigned agent | |
| Appointment rescheduled | Assigned agent | Assigned agent | |

Identical-event dedupe only (same `event_type` + recipient/group). Distinct events such as `new_lead` + `appointment_confirmed` both send.

## Reminder limitation (RESTRICTED)

Precise 24-hour and 1-hour appointment reminders are limited by Vercel Hobby cron cadence (daily enqueue + flush). Do not report precise reminder latency as verified without a higher-frequency cron or alternative scheduler.

## Free-tier monitoring

Continue watching Resend free-tier send volume after labeled tests and genuine Highwater lead traffic. Do not purchase upgrades without founder authorization.
