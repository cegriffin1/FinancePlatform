# Highwater customer launch readiness (operations)

**Status:** Evidence audit + runbook stubs — do not treat unchecked items as operational.  
**Baseline:** `ad11dc28466961117e8925d5e36d3abae98b8377`  
**Production app (snapshot):** `https://altus-peach.vercel.app`  
**Production Supabase:** `ljglwkijdwcawckltavz`  
**Staging Supabase:** `xrxikvktrngmbiavhwlp`

## Launch gate

| Control | Evidence | Status |
| --- | --- | --- |
| Fail-closed when unset | `src/lib/launchGate.ts` | Verified in code |
| Production env snapshot omits `HIGHWATER_PUBLIC_LAUNCH` | `.altus-production.env` | Fail-closed **if** that snapshot matches hosted Vercel |
| Hosted Vercel production value | Not readable without Vercel auth | **Unverified** |
| Local `.env.local` = `open` | Local only | Staging hygiene risk (see `docs/env/local-launch-gate-recommendation.md`) |

## Backup & restore

| Control | Status |
| --- | --- |
| Supabase PITR / daily backups enabled | **Unverified** — confirm in Supabase dashboard for production project |
| Independent encrypted off-platform copy | **Missing evidence** |
| Documented restore drill with timestamp | **Missing evidence** |
| RPO/RTO targets approved | **Missing** |

### Runbook stub — restore drill (staging first)

1. Snapshot staging project identity (`xrxikvktrngmbiavhwlp`).
2. Restore to a disposable project / branch (never overwrite production).
3. Record start/end time, data freshness, and application smoke checks.
4. Store evidence outside git (ops ticket + encrypted archive).

## Monitoring & alerting

| Control | Status |
| --- | --- |
| Structured app errors (`logAltusError`) | Present in code |
| Hosted uptime / error alerting (Vercel/Sentry/etc.) | **Unverified** |
| On-call ownership | **Missing named owner** |
| Privacy-request SLA alerts | N/A until ops approve timeframe |

## Rollback

| Control | Status |
| --- | --- |
| Vercel instant rollback to prior deployment | Available on Vercel (standard) — **confirm access** |
| Feature flags / launch gate as kill switch | `HIGHWATER_PUBLIC_LAUNCH` fail-closed |
| Meta LIVE OAuth kill switch | `LIVE_SOCIAL_OAUTH_ENABLED=false` in code |

## Support & privacy operations

| Control | Status |
| --- | --- |
| In-product privacy request form | Implemented: `/privacy/request` + `/api/privacy-requests` |
| Verified privacy mailbox | **Not configured** (intentionally) |
| Internal queue / status tracking | Operator UI `/app/privacy-requests` + dual-mode repository; migration `20261031180000_privacy_requests.sql` **prepared, not applied** |
| Automatic production deletion | **Disabled by design** |
| Named support owner | **Missing** |

## Retention / deletion

| Control | Status |
| --- | --- |
| Field-level retention hints | Present on inventory types |
| Approved retention schedule | **Missing legal/business approval** |
| Deletion runbook with dual control | **Missing** |

## Required approvals before controlled customer launch

1. Counsel-approved Privacy Policy + Terms (`HIGHWATER_LEGAL_DOCUMENTS_STATUS=approved`).
2. Counsel-approved consent v2.1 (or successor) — remove `draft_for_legal_review` only after approval.
3. Explicit production `HIGHWATER_PUBLIC_LAUNCH=open` change with rollback owner.
4. Backup restore evidence + monitoring owner named.
5. Support / privacy-request operating procedure with verified contact channel.
