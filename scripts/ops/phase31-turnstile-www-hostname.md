# Phase 3.1 — Turnstile hostname: add www

**Do not expose secret keys.** Site key remains public; secret stays in Vercel only.

## Required founder action (Cloudflare Turnstile dashboard)

1. Open [Cloudflare Dashboard](https://dash.cloudflare.com) → Turnstile
2. Select the existing widget used by ALTUS production (`NEXT_PUBLIC_TURNSTILE_SITE_KEY`)
3. **Hostname management** → add:
   - `www.highwaterctl.com`
4. Keep existing:
   - `app.highwaterctl.com`
   - any staging / preview hosts already approved
5. Save

No Vercel env secret rotation is required for hostname-only changes.

## Verification after DNS + hostname update

| Check | Expected |
|---|---|
| Valid token on life intake (`app`) | Accepted |
| Missing / invalid token | Rejected |
| Hostname in siteverify response | Matches request host |
| Rate limiting | Unchanged |
| Synthetic intake | Staging-only path remains gated |

Ops probes (authorized secrets only, never print keys):

```bash
# optional local/staging harness — do not run against prod without ALLOW flags
node scripts/ops/alert-delivery-test.local.mjs
```

Turnstile mode in production remains controlled by `ALTUS_TURNSTILE_MODE` + launch gates.
