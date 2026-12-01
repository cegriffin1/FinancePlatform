# AGENT ONBOARDING REPORT — Highwater Restricted Sales Agents

**Status: Norge + Alex provisioned in ALTUS · live intake preserved · invite email delivery RESTRICTED**

| Field | Value |
|---|---|
| Production deploy | `dpl_DUkgjFwLzVoGjXFbW6igypriyCpB` (Ready) |
| Production aliases | `https://app.highwaterctl.com`, `https://www.highwaterctl.com`, `https://altus-peach.vercel.app` |
| Onboarding commits | `df8a5a1` (ACL + invite redirects + script), `397e8d0` / `9342583` (typecheck fixes) |
| Branch | `origin/feature/altus-launch-sprint` |
| Supabase ref | `ljglwkijdwcawckltavz` only |
| Migration applied | `20261201180000_member_campaign_access.sql` via `supabase db query --remote=ljglwkijdwcawckltavz` |
| Demo mode | **OFF** — intake flags unchanged |

## Intake protection (must remain enabled)

| Flag / control | Observed | Result |
|---|---|---|
| `HIGHWATER_EDUCATIONAL_LEAD_INTAKE_AUTHORIZED` | `true` | **PASS** |
| `HIGHWATER_PUBLIC_CONSENT_AUTHORIZED` | `true` | **PASS** |
| `HIGHWATER_PUBLIC_LAUNCH` | `open` | **PASS** |
| `NEXT_PUBLIC_HIGHWATER_RETIREMENT_ASSESSMENT_ENABLED` | `true` | **PASS** |
| `ALTUS_PUBLIC_LAUNCH_CAMPAIGN_ALLOWLIST` | includes `altus/retirement-opportunity` | **PASS** |
| `ALLOW_LIVE_AD_PUBLISH` | `false` | **PASS** (budgets not raised) |
| `POST /api/public/assessment-session` on `app.highwaterctl.com` | HTTP **200** after deploy + onboard | **PASS** |

## Requirement matrix

| Requirement | Result | Evidence |
|---|---|---|
| Vitest ACL/permission tests | **PASS** | `campaign-lead-access.test.ts` + `keys.test.ts` — 9/9 |
| `member_campaign_access` exists in production | **PASS** | REST 200; 2 ACL rows after onboard |
| `restricted_sales_agent` system role | **PASS** | Role present; permissions attached by migration |
| Deploy Ready + `app.highwaterctl.com` alias | **PASS** | `dpl_DUkgjFwLzVoGjXFbW6igypriyCpB` Ready; alias confirmed |
| Live intake remains enabled | **PASS** | Flags unchanged; assessment-session 200 |
| No ad budget / purchase actions | **PASS** | Not attempted; `ALLOW_LIVE_AD_PUBLISH=false` |
| Secrets / invite links / passwords not printed | **PASS** | Ops logs redacted; no action_links in evidence |
| Marketplace gate for campaign-restricted agents | **PASS** | Deployed code returns 403 when `allowedCampaignIds !== null` |

## Agent verification

### Norge (`Norge@rhpinsurance.com`)

| Check | Result | Detail |
|---|---|---|
| ALTUS membership active | **PASS** | member `91ebc8da-…` active |
| Role = `restricted_sales_agent` only | **PASS** | single role key |
| Campaign ACL = retirement-opportunity only | **PASS** | campaign `2f3c71dc-0e03-417c-a9e6-661b446bf29c` only |
| RHP membership inactive (Norge) | **PASS** | RHP member `04d87bd3-…` status `inactive` |
| `is_platform_admin` false | **PASS** | profile flag false |
| Invitations row pending | **PASS** | invite `9c169764-…` status `pending` (expires ~2026-12-04) |
| Invite / recovery email | **RESTRICTED** | First execute: recovery API accepted (`recovery_submitted: true`) but **inbox delivery not verified**. Later retries hit email rate limit / cooldown. Do **not** claim inbox delivery. |

### Alex (`amars.financial@gmail.com`)

| Check | Result | Detail |
|---|---|---|
| ALTUS membership active | **PASS** | member `35098fdf-…` active |
| Role = `restricted_sales_agent` only | **PASS** | single role key |
| Campaign ACL = retirement-opportunity only | **PASS** | campaign `2f3c71dc-…` only |
| RHP membership inactive / absent | **PASS** | no RHP membership rows |
| `is_platform_admin` false | **PASS** | profile flag false |
| Invitations row pending | **PASS** | invite `540db264-…` status `pending` (expires ~2026-12-04) |
| Auth user creation | **PASS** (fallback) | Official script `inviteUserByEmail` failed with `email rate limit exceeded` (multiple retries). Provisioned via approved `admin.createUser` fallback (no password/link printed). |
| Invite / recovery email | **FAIL / RESTRICTED** | `inviteUserByEmail` rate-limited; recovery API not successfully submitted in fallback window. **No inbox delivery claimed.** Fresh password-setup email still required when rate limit clears. |

## Invitation status summary

| Agent | DB invitation | Auth email API | Inbox delivery |
|---|---|---|---|
| Norge | **pending** | Recovery accepted once on first EXECUTE; later rate-limited | **Not verified** |
| Alex | **pending** | Invite email rate-limited; createUser fallback used | **Not verified / not claimed** |

## Execution notes

1. Production env pulled via Vercel CLI to a temp file outside the repo (ref confirmed `ljglwkijdwcawckltavz`). Temp files deleted after this report.
2. Deploy used a clean git worktree of commit `9342583` with `vercel deploy --prod` — no intake env vars modified.
3. Official script dry-run then EXECUTE completed; Norge provisioned by script; Alex required createUser fallback after repeated `email rate limit exceeded`.
4. Re-running EXECUTE for Norge is idempotent for membership/ACL; invitation rows were refreshed to newest pending IDs listed above.

## Follow-ups (blocking for agent login email only)

1. When Supabase Auth email rate limit clears, send password-setup / recovery emails for **Alex** (and re-send Norge if inbox not received).
2. Confirm agents can complete `/auth/set-password` → login → `/app/leads` without marketplace or org-admin surfaces.
3. Do not enable demo mode or strip allowlist/assessment flags.

## Remains intentionally disabled

- Live ad publish / budget increases
- Demo / educational-only intake mode
- Claiming email inbox delivery without independent evidence
