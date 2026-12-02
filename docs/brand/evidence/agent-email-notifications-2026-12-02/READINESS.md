# Highwater agent email notifications — readiness

**Status: NOT OPERATIONAL for genuine leads**

Code, durable outbox, preferences, and hooks are implemented. Live genuine sends remain gated until Resend domain authentication and inbox delivery are verified.

## Provider evaluation (free tier)

| Provider | Free tier | Fit |
| --- | --- | --- |
| **Resend** (selected) | 3,000 emails/month · 100/day · 3 domains | Best Next.js fit; API + webhooks; no paid plan required |
| Brevo | 300 emails/day free | Viable alternative; not selected |
| SendGrid | Trial then paid | Avoided (cost risk) |

## Required production env (not yet fully set)

```
RESEND_API_KEY=...
AGENT_EMAIL_FROM=notifications@highwaterctl.com
AGENT_EMAIL_FROM_NAME=Highwater Capital | ALTUS
AGENT_EMAIL_NOTIFICATIONS_ENABLED=false   # flip to true only after inbox proof
RESEND_WEBHOOK_SECRET=...                 # optional but recommended
CRON_SECRET=...                           # Vercel cron auth
```

## Domain authentication blockers (observed 2026-12-02)

- `highwaterctl.com` has **no MX** and **no DMARC** TXT today.
- Resend requires adding SPF + DKIM (and preferably DMARC) for `notifications@highwaterctl.com` (or a subdomain such as `mail.highwaterctl.com` / `notifications.highwaterctl.com`).
- Until Resend shows the domain as **Verified**, API sends to Norge/Alex will fail or be rejected.

## Recipients (authorized)

| Agent | Email | Campaign scope |
| --- | --- | --- |
| Norge | Norge@rhpinsurance.com | retirement-opportunity only (`restricted_sales_agent`) |
| Alex | amars.financial@gmail.com | retirement-opportunity only (`restricted_sales_agent`) |

Defaults: new-lead / confirmed / callback broadcast ON for both.

## What is excluded

- RHP Insurance leads
- Synthetic / founder test leads (`isSyntheticOrTestLead`)
- Customer PII in email body (internal lead UUID + CRM CTA only)
- Customer marketing email / SMS (still disabled / synthetic nurture adapter)

## Cron note (Vercel Hobby)

Vercel Hobby allows **one cron per day**. The route `/api/cron/agent-email-notifications` runs daily at 13:00 UTC as a safety net. Near-real-time sends rely on opportunistic outbox processing when events are enqueued (lead/appointment/callback). Reminder windows are also scanned during those opportunistic flushes when live sends are enabled.

## Activation checklist

1. Create free Resend account (founder-owned).
2. Add + verify sending domain for Highwater (`notifications@highwaterctl.com` or subdomain).
3. Add `RESEND_API_KEY` (+ optional `RESEND_WEBHOOK_SECRET`, `CRON_SECRET`) to Vercel production.
4. Run labeled test via `/api/ops/agent-email-test` or Settings → Agent email notifications.
5. Confirm **inbox** receipt with Norge and Alex (not only API accept).
6. Confirm Resend `last_event=delivered` (or webhook delivered).
7. Only then set `AGENT_EMAIL_NOTIFICATIONS_ENABLED=true`.

## Honest delivery claim rule

Provider HTTP 200 / `sent` ≠ operational. Require inbox confirmation + delivery event.
