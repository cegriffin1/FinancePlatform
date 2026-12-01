# Native ALTUS Calendar — Production Deployment Report

**Date:** 2026-11-30  
**Branch:** `feature/altus-launch-sprint`  
**Calendar commits:** `05dc2e8` … `511a2f2` (+ follow-up commit for availability publish defaults)  
**Prior live production:** `dpl_2fV3UAYjGpFwBXCAZLwsQmxWS4Mg`  

## Connectivity diagnosis (agent environment)

| Check | Result |
|---|---|
| Remote | `git@github.com:cegriffin1/FinancePlatform.git` |
| Branch | `feature/altus-launch-sprint` (ahead of origin) |
| HTTPS github.com | Reachable (HTTP 200) |
| SSH DNS `github.com` | **FAIL** — `Could not resolve hostname` / `Unknown host` |
| `git push` (SSH) | **FAIL** — same DNS error |
| Vercel CLI | Intermittent `fetch failed` / whoami hung |
| Production deploy this session | **NOT completed** — do not treat as live |

**Conclusion:** This agent environment cannot reliably push or deploy. Complete from your Mac using the commands below.

## Migrations (reviewed — additive / non-destructive)

| File | Safety |
|---|---|
| `20261201010000_native_calendar_scheduling.sql` | Creates settings/connections/busy/blocks tables; extends `lead_appointments`; RLS; no drops |
| `20261201020000_calendar_availability_published.sql` | Adds `availability_published` default false; updates column defaults only |

**Rollback:** Leave tables unused; redeploy prior Ready deploy; disconnect calendar connections (clears sealed creds). Do not DROP in production without a separate plan.

**Backup / staging:** Run backup + staging apply on your Mac before production (commands below). Agent could not access Supabase production from this network path.

## Defaults (configurable; unpublished until you confirm)

- Time zone: `America/New_York`
- Days: Mon–Fri 09:00–17:00
- Duration: 30 minutes
- Buffer: 15 minutes
- Min notice: 24 hours
- Booking window: 30 days
- `availability_published`: **false** (public Q25 does not treat these as genuine slots)
- Hard booking env + org flags: **off**

## URLs (after you deploy)

- Calendar: https://app.highwaterctl.com/app/calendar  
- Integrations: https://app.highwaterctl.com/app/settings/integrations/calendar  
Both require ALTUS auth + calendar permissions (`calendar.view` / `calendar.integrations.manage`).

## Modes preserved

| Mode | Behavior |
|---|---|
| Public educational demo | Illustrative Q25 only |
| Founder authenticated preview | `/app/calendar` + unpublished slot preview API |
| Authorized live | Requires publish + intake/hard-booking gates (still off) |

Simulated iCloud labeled **SIMULATION — NOT LIVE**; restricted outside production unless `ALTUS_ICLOUD_SIMULATION` set.

## Safeguards preserved

- Retirement intake enable flag not set  
- Public hard booking not enabled  
- No ads / paid services / redesign / fabricated legal approvals  
- RHP life campaign untouched  

## Exact commands on your Mac

```bash
cd ~/Projects/FinancePlatform
git checkout feature/altus-launch-sprint
git status
git log --oneline 05dc2e8^..HEAD | head -20

# 1) Push (no force)
git push -u origin HEAD

# 2) Deploy production (existing ALTUS Vercel project)
npx vercel whoami
npx vercel --prod --yes
# Record the printed deployment ID

# 3) Backup production DB (your approved method), then migrate staging → prod
# Example if using Supabase CLI linked projects:
npx supabase db push   # against staging first, verify, then production

# 4) Verify (signed in)
open https://app.highwaterctl.com/app/calendar
open https://app.highwaterctl.com/app/settings/integrations/calendar

# Helper script also at:
# scripts/ops/deploy-native-calendar.mac.sh
```

## Founder testing (no Apple credentials required)

1. Sign in → `/app/calendar`  
2. Confirm defaults; adjust hours/blocks; leave **Publish** off until you confirm  
3. Create / reschedule / cancel a synthetic appointment with a test lead id  
4. Open lead CRM appointment panel  
5. Optional (non-prod): Integrations → **Connect simulated iCloud** (badge must say SIMULATION — NOT LIVE)  
6. Q25 on public site remains educational demo until intake + publish authorized  

## Local verification this session

- Unit/integration: **49 passed** (42 readiness + calendar suites)
- TypeScript: clean
- `npm run build`: **succeeded** on re-run (includes `/app/calendar` and integrations routes)
- Playwright: not run against production (no deploy)
- Screenshots: not captured (prod routes not live with this code; auth required)

## Production deployment ID

**Not assigned this session** — push/deploy did not complete from the agent.

## Rollback

1. Promote prior Ready deploy `dpl_2fV3UAYjGpFwBXCAZLwsQmxWS4Mg` in Vercel **or** redeploy previous commit  
2. Keep `ALTUS_APPOINTMENT_HARD_BOOKING_ENABLED` unset  
3. Keep `availability_published` false  
4. Disconnect any calendar connection in settings  

## Remaining founder actions

1. Run Mac push + Vercel prod deploy; record deployment ID  
2. Backup DB; apply calendar migrations staging → production  
3. Verify both `/app/calendar` URLs while signed in  
4. Confirm/adjust hours; only then click **Publish public availability**  
5. Connect real iCloud later (app-specific password) when ready  
6. Do not enable retirement intake or hard booking until separate authorization  
