# Agent email activation attempt — 2026-12-02

## Verdict

**NOT OPERATIONAL.** Live sends remain disabled.

`AGENT_EMAIL_NOTIFICATIONS_ENABLED` was **not** set to `true`.

## Verified

| Check | Result |
| --- | --- |
| Production deploy founder cited | `dpl_Exw3aSDMwAfP8K8bNiwZSgV4gXwA` Ready → app.highwaterctl.com |
| Follow-up sanitize deploy | `dpl_Cw7JZ73ag5reGyYHFzGE3gHRjRh5` Ready → app.highwaterctl.com |
| `RESEND_API_KEY` present in Vercel Production | Yes (encrypted; listed 14m before first test) |
| Runtime `resendConfigured` | `true` |
| Sender default | `notifications@highwaterctl.com` (display: Highwater Capital \| ALTUS) |
| Recipients enabled | Norge@rhpinsurance.com, amars.financial@gmail.com |
| Secured test endpoint | `POST /api/ops/agent-email-test` → HTTP 200 |
| DKIM (`resend._domainkey.highwaterctl.com`) | TXT present |
| SPF | Present on `send.highwaterctl.com` (Resend send subdomain); root TXT has no SPF include |
| DMARC (`_dmarc.highwaterctl.com`) | **Missing** |

## Delivery evidence (labeled test)

Queued 2 test messages to Norge + Alex via production.

Resend API response for both:

- status: `retrying`
- `lastError`: **API key is invalid**
- `providerMessageId`: null
- `providerAccepted`: false
- `deliveryVerified`: false

No inbox confirmation possible until Resend accepts the key.

## Activation gate

Do **not** enable genuine notifications until:

1. Founder creates a **new** Resend API key in the same Resend team that owns verified `highwaterctl.com`.
2. Replace `RESEND_API_KEY` in Vercel Production (paste raw `re_…` value only — no quotes).
3. Redeploy (or wait for env propagation + redeploy).
4. Re-run Settings → **Send labeled test to Norge + Alex** (or `POST /api/ops/agent-email-test`).
5. Confirm Resend accepts (`status=sent` + message id), then inbox receipt from both agents / `delivered` event.
6. Only then set `AGENT_EMAIL_NOTIFICATIONS_ENABLED=true` and redeploy.

## Safety preserved

- Live flag remains off → genuine lead/appointment paths do not send production agent mail.
- Failed provider calls are queued/retried and do not interrupt intake/booking (best-effort notify wrappers).
- Customer marketing email / SMS / external distribution remain disabled.
