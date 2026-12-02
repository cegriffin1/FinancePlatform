# Agent email activation result — 2026-12-02

## Status

**Live sends ENABLED** (`AGENT_EMAIL_NOTIFICATIONS_ENABLED=true`).

**Mailbox delivery not fully verified yet** — Resend accepted messages with provider IDs, but `last_event=delivered` / agent inbox confirmation is still outstanding. Treat as **provisionally active**.

## Production deploy

- Founder key redeploy: `dpl_285F59u8XLSLFwTiGYePt8fVLrMJ` (Ready)
- Activation hardening: `dpl_J8KsNoZi74ABi4gD4rLXuuARCQvC` then `altus-or2k1eodp…` Ready on https://app.highwaterctl.com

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

### Event sweep (new_lead / appointment_confirmed / callback_requested)

- `providerAccepted: true`
- Dedupe: Alex `new_lead` suppressed (`Superseded by appointment_confirmed`)
- Callback + confirmed rows accepted with provider message IDs (see outbox around 20:22Z)
- `deliveryVerified: false` (no `delivered` event observed in-app yet)

## Safety

- Invalid-key historical outbox rows suppressed (6) — no backlog replay
- Synthetic/test leads still excluded from genuine production notifications
- RHP leads excluded; Highwater retirement campaign only
- Customer marketing email / SMS / external distribution remain disabled
- Notify wrappers remain best-effort (cannot interrupt intake/booking)

## Remaining blockers / follow-ups

1. **Inbox confirmation** from Norge and Alex for the labeled `[TEST]` emails.
2. Confirm Resend dashboard shows **Delivered** (or wire webhook `RESEND_WEBHOOK_SECRET` for automatic `delivered` updates).
3. Optional: raise DMARC from `p=none` after mailbox reputation looks healthy.
