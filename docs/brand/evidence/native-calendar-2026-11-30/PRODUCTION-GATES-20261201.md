# Production gates — 2026-12-01

## Security go/no-go: CONDITIONAL GO

`npm audit --omit=dev` after Next.js 15.5.29:

| Finding | Severity | Decision |
|---|---|---|
| Next.js criticals (RCE / cache poisoning ≤15.5.26) | critical | **Resolved** by 15.5.29 |
| Nested `postcss` under Next | high | Accept residual — fix requires Next 16 major |
| `zod` 3.x collection memory exhaustion | high | Accept residual — Zod 4 is breaking; API body limits + fail-closed rate limit reduce exposure |

**Decision: GO for calendar production deploy** with residual deferred majors documented. Do not `npm audit fix --force`.

## Encrypted production backup: VERIFIED

- File: `~/altus-db-recovery/encrypted/prod_20261201T015934Z_logical_bundle.tar.enc`
- sha256_enc: `835e5b9b53d4467ae6be25ee4ec9f21518545cf37dc2a01be92131b1eedcdc34`
- Round-trip decrypt match: **YES**
- `pg_restore -l` TOC entries: **1175**
- Evidence: `backup_integrity_20261201T015934Z.txt`

## Database identities

| Env | Project | Host |
|---|---|---|
| Staging | `xrxikvktrngmbiavhwlp` (Altus-Lead-Staging) | `db.xrxikvktrngmbiavhwlp.supabase.co` |
| Production | `ljglwkijdwcawckltavz` | `db.ljglwkijdwcawckltavz.supabase.co` |

## Migrations applied

### Staging
- `20261113180000` already present (skipped)
- Applied: `20261201010000`, `20261201020000`
- Verified: calendar tables + RLS, rate-limit RPC, 8 existing preference appointments preserved

### Production
- Recorded/idempotent: `20261113180000` (objects already existed)
- Applied: `20261201010000`, `20261201020000`
- Verified: calendar tables, `availability_published`, rate-limit RPC, 3 existing preference appointments preserved
- Attribution: `assessment_sessions.attribution` jsonb — **no column migration required**
- Not applied: live intake engine, unrelated ops migrations beyond rate-limit

## Vercel target

- Project: `altus` / `prj_ayGJD8d6ZVCjTJXuwfn3J3CafJR3`
- Team: `team_pRJa8bQaihFIQcsxBeUOHhhn`
- Release commit: `8471462`
- Deploy source: `~/Projects/FinancePlatform-release-8471462` (clean)

## Additional security checks

- `/api/dev/generate-test-lead`: gated by `isGrowthDevToolsEnabled()` → `NODE_ENV !== "production"` → **404 in production**
- Assessment analytics: `trackAssessmentFunnelEvent` uses `sanitizeAnalyticsParams`; consent defaults denied; no answer values in GA events
- `RetirementAssessmentExperience` useEffect: depends on `current?.id` intentionally for question_viewed dedupe — not a persistence bug; no cosmetic change

## Safeguards still on

- Genuine Highwater retirement intake: disabled until founder gates
- Public hard booking: disabled
- Availability unpublished until founder confirms
- No iCloud required
- No paid services / ad budget changes
