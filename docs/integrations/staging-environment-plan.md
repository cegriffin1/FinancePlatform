# ALTUS dedicated staging environment plan

**Status:** Plan only — not provisioned.  
**Baseline commit:** `ad11dc28466961117e8925d5e36d3abae98b8377`  
**Do not reuse production aliases as staging.**

## Current inventory (verified locally)

| Identity | Value |
| --- | --- |
| Production app URL (committed snapshot) | `https://altus-peach.vercel.app` |
| Production Supabase | `ljglwkijdwcawckltavz` (`https://ljglwkijdwcawckltavz.supabase.co`) |
| Staging Supabase | `xrxikvktrngmbiavhwlp` (`https://xrxikvktrngmbiavhwlp.supabase.co`, project name Altus-Lead-Staging) |
| Linked CLI project | staging (`supabase/.temp/project-ref`) |
| Dedicated staging Vercel hostname | **Not verified / not found** |
| Local app URL | `http://localhost:3000` (points at staging Supabase) |

## Recommended staging hostname

`https://staging.altus.highwaterctl.com`

Fallback if DNS not ready: a **separate** Vercel project (e.g. `altus-staging`) with its own `*.vercel.app` hostname — never an alias of `altus-peach`.

## Branch / deployment strategy

1. Create Vercel project `altus-staging` (or Production/Preview split with explicit Staging environment).
2. Deploy from `feature/altus-launch-sprint` (or `main` once merged) to Staging only.
3. Production project `altus` continues to own `altus-peach.vercel.app` + production Supabase only.
4. Preview deployments may use staging Supabase **or** simulation mode — never production service role.

## Environment variable mapping (staging)

| Variable | Staging value guidance |
| --- | --- |
| `NEXT_PUBLIC_APP_URL` | `https://staging.altus.highwaterctl.com` |
| `NEXT_PUBLIC_SUPABASE_URL` | staging project URL only |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | staging anon/publishable only |
| `SUPABASE_SERVICE_ROLE_KEY` | staging service role only |
| `ALTUS_DATA_MODE` | `supabase` |
| `PROVIDER_MODE` | `SIMULATION` |
| `ALLOW_LIVE_AD_PUBLISH` | `false` |
| `HIGHWATER_PUBLIC_LAUNCH` | `closed` (or unset → fail closed) |
| `LIVE_SOCIAL_OAUTH_ENABLED` | keep code `false` until Meta E2E approved |
| `META_APP_ID` / `META_APP_SECRET` | staging Meta app only |
| `META_REDIRECT_URI` | `https://staging.altus.highwaterctl.com/api/marketing/oauth/callback` |
| `PROVIDER_CREDENTIAL_ENCRYPTION_KEY` | unique staging secret (≥16 chars) |
| `OAUTH_STATE_SIGNING_SECRET` | unique staging secret |
| `ALTUS_ENVIRONMENT` (recommended add) | `staging` |

**Never** copy production service-role or Meta secrets into staging.

## Domain / HTTPS

- HTTPS required for Meta Valid OAuth Redirect URIs (localhost HTTP allowed for local-only testing).
- Exact callback path: `/api/marketing/oauth/callback`
- `META_REDIRECT_URI` origin must equal `NEXT_PUBLIC_APP_URL` origin

## Access restrictions

- Vercel Deployment Protection (password / SSO) for staging hostname
- `HIGHWATER_PUBLIC_LAUNCH=closed` — anonymous intake blocked; ALTUS launch-tester org members may test
- Restrict Meta app to Development mode + listed testers initially

## Search engine / communications hygiene

- Send `X-Robots-Tag: noindex, nofollow` on staging (middleware when `ALTUS_ENVIRONMENT=staging`)
- Disable or stub real email/SMS providers in staging; use sink / log-only adapters
- Do not connect production ESP / Twilio credentials

## Rollback

1. Disable Meta LIVE flag (code remains false until approved)
2. Remove Meta env vars from staging
3. Redeploy previous known-good staging deployment
4. Soft-disconnect `integration_connections` rows for Meta if needed (staging only)

## Next implementation task (after approval)

Provision dedicated staging hostname + Vercel staging env vars, then Meta developer app with that exact callback.
