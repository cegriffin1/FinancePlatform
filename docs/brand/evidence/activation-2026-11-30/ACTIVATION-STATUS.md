# Activation status — 2026-11-30 / 2026-12-01

## Security decision: CONDITIONAL GO (activation still blocked)

| Risk | Mitigation | Status |
|---|---|---|
| Next nested PostCSS | Build-time CSS only; no attacker-controlled CSS intake | Accept residual |
| Zod collection DoS | `safeJsonBody` 16–32 KiB caps + string/array/record bounds on public APIs | Deployed `bf368f0` / `dpl_BbJfMEqP6A44qmmHFctB4vvvrfMM` |
| Rate limit | Durable Supabase RPC; public leads/session/progress/appointments use `distributedRateLimit` fail-closed | Live |
| Turnstile | Production keys present; mode fails closed when launch open | Configured |
| Commercial hosting | Vercel basic/plan-default | Confirm Pro eligibility before scaling ads |

## Critical marketing finding

**Public retirement assessment is EDUCATIONAL DEMO ONLY.**

Banner on https://app.highwaterctl.com/assessment/retirement:

> Explore our retirement assessment. This educational preview does not save your answers or schedule appointments.

`NEXT_PUBLIC_HIGHWATER_RETIREMENT_ASSESSMENT_ENABLED` is **not** present in production env. Paid traffic to this URL or homepage embed currently cannot create genuine leads.

## Deployments

| Role | ID | Commit |
|---|---|---|
| Calendar launch | `dpl_99djsFSa7RmAJPxCuNUVyzMnRAu9` | `8471462` |
| Security body-limit patch | `dpl_BbJfMEqP6A44qmmHFctB4vvvrfMM` | `bf368f0` |
| Rollback | `dpl_2fV3UAYjGpFwBXCAZLwsQmxWS4Mg` | prior |

## Authenticated verification

Login gates verified for `/app/calendar` and integrations. Full founder-authenticated CRM/calendar/Q25 synthetic live path requires founder credentials in-session (not completed by agent).

## Activation not executed

No genuine Highwater intake enabled. No hard booking enabled. No counsel approval fabricated. No ad budget changes. No external distribution.
