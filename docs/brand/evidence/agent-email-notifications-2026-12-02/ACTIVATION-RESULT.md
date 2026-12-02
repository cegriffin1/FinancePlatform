# Agent email activation result — 2026-12-02

## Status

**Live sends ENABLED** (`AGENT_EMAIL_NOTIFICATIONS_ENABLED=true`).

**Inbox delivery: CONFIRMED** — founder received direct confirmation from both Norge and Alex that Highwater test emails arrived in their inboxes. See `INBOX-CONFIRMED.md`.

## Production deploy (email path)

- Founder key redeploy: `dpl_285F59u8XLSLFwTiGYePt8fVLrMJ` (Ready)
- Activation hardening: `dpl_J8KsNoZi74ABi4gD4rLXuuARCQvC` then subsequent Ready deploy on https://app.highwaterctl.com

## DNS

| Record | Result |
| --- | --- |
| DMARC `_dmarc.highwaterctl.com` | `v=DMARC1; p=none;` present |
| DKIM `resend._domainkey.highwaterctl.com` | TXT present |
| SPF | Present on `send.highwaterctl.com` (Resend send subdomain) |

## Provider acceptance evidence (labeled tests)

### Round 1 — delivery_test (after key replacement)

| Recipient | Status | Provider message ID |
| --- | --- | --- |
| Norge@rhpinsurance.com | sent | `01a23861-5ad6-7d0b-be80-cb9352a70070` |
| amars.financial@gmail.com | sent | `01a23861-5bbc-7435-8306-24f6e61e743b` |

### Round 2 — delivery_test

| Recipient | Status | Provider message ID |
| --- | --- | --- |
| Norge@rhpinsurance.com | sent | `01a23866-ecc0-71b2-a595-e65968b870a5` |
| amars.financial@gmail.com | sent | `01a23866-eda0-7a91-bf5c-3f07de6090ec` |

## Dedupe policy (post-closeout)

- Suppress only **identical** `event_type` duplicates for the same recipient/group.
- Do **not** suppress legitimate `new_lead` because a later `appointment_confirmed` occurs.

## Safety

- Invalid-key historical outbox rows suppressed — no backlog replay
- Synthetic/test leads excluded from genuine production notifications
- RHP leads excluded; Highwater retirement campaign only
- Customer marketing email / SMS / external distribution remain disabled
- Notify wrappers remain best-effort (cannot interrupt intake/booking)

## Remaining limitations

1. Precise **24h / 1h reminder latency** is RESTRICTED on Hobby cron (daily).
2. Optional: raise DMARC from `p=none` after mailbox reputation looks healthy.
3. Optional: wire `RESEND_WEBHOOK_SECRET` for automatic `delivered` status updates (inbox already human-confirmed).
