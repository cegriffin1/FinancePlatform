# Clean release build fix — 2026-11-30

## Root cause

Commit `96cc084` imported `@/lib/distributedRateLimit` from
`src/app/api/public/assessment-session/route.ts`, but
`src/lib/distributedRateLimit.ts` and its migration remained untracked.
Clean worktrees/`npm ci` builds therefore failed with module-not-found.

Additional committed TypeScript gaps (also missing from `96cc084`):

- Assessment attribution fields (`channel`, click IDs) on `AssessmentSession`
- `LIFE_INSURANCE_SCORING_RULES` export used by RHP life tests

## Corrective commits (local, not yet pushed)

| Commit | Purpose |
|---|---|
| `dc789b1` | distributedRateLimit + rate_limit_buckets migration + Next 15.5.29 |
| `2649e8e` | attribution type fields + life-insurance scoring rules |
| `8c3f548` | vertical-slice legal fixture stubs (tests only) |
| `b0481ca` | style semicolon (HEAD) |

## Clean worktree verification (`8c3f548`)

Path: `~/Projects/FinancePlatform-release-8c3f548db362ff70b1ae3cce3c727ab9f6a1d132`

- `npm ci` — ok
- `npx tsc --noEmit` — pass
- `npm run lint` — pass (warnings only)
- Targeted vitest (calendar, growth, security, life, rate-limit) — **117/117**
- Tenant isolation samples — pass
- `npm run build` — **pass** (includes `/app/calendar`, integrations/calendar)

## Intentionally not committed

Unrelated WIP remains local only (intake engine, ops alert routes, session-bridge,
marketingFoundation social-launch entry, brand docs/screenshots, etc.).

## Production security audit (`npm audit --omit=dev`)

After Next `15.5.29`:

- Critical production: **0** (was Next RCE/cache poisoning ≤15.5.26)
- Remaining (require major upgrades — deferred):
  - `postcss` high — nested under Next; fix wants Next 16
  - `zod` high — memory exhaustion on oversized collections; fix wants Zod 4
  - `next` moderate advisory residual via nested postcss

Dev-only criticals remain on vitest/tinypool (not production runtime).

## Migrations required by corrected release

Additive / non-destructive (no DROP/TRUNCATE):

1. `20261113180000_rate_limit_buckets.sql` — durable rate-limit RPC
2. `20261201010000_native_calendar_scheduling.sql` — calendar schema
3. `20261201020000_calendar_availability_published.sql` — publish gate default false

Do not apply production until staging verification + encrypted backup.
Do not re-apply migrations already present in target history.

## Safeguards preserved

- Genuine retirement intake remains gated
- Public hard booking remains gated
- `availability_published` defaults false
- No iCloud credentials required
- No paid services / ad budget changes
