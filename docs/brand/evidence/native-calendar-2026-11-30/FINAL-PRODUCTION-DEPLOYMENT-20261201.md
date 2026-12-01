# FINAL PRODUCTION DEPLOYMENT — Native Calendar — 2026-12-01

## Verdict

**Production deployment completed and verified.**

| Item | Value |
|---|---|
| Git commit | `8471462` |
| Deploy source | `~/Projects/FinancePlatform-release-8471462` (clean) |
| Vercel project | `altus` / `prj_ayGJD8d6ZVCjTJXuwfn3J3CafJR3` |
| Deployment ID | `dpl_99djsFSa7RmAJPxCuNUVyzMnRAu9` |
| Production URL | https://app.highwaterctl.com |
| Inspector | https://vercel.com/griffinjr25-7517s-projects/altus/99djsFSa7RmAJPxCuNUVyzMnRAu9 |
| Rollback target | `dpl_2fV3UAYjGpFwBXCAZLwsQmxWS4Mg` (`altus-5ww4b08f6-…`, Ready) |

## 1. Security go/no-go: CONDITIONAL GO

Production audit (`npm audit --omit=dev`) after Next 15.5.29:

- Critical Next RCE/cache issues: **resolved**
- Residual: nested `postcss` (needs Next 16), `zod` 3.x DoS advisory (needs Zod 4)
- Decision: **GO** — do not force major upgrades for this release

## 2. Supabase identities

| Env | Ref | Host |
|---|---|---|
| Staging | `xrxikvktrngmbiavhwlp` (Altus-Lead-Staging) | `db.xrxikvktrngmbiavhwlp.supabase.co` |
| Production | `ljglwkijdwcawckltavz` | `db.ljglwkijdwcawckltavz.supabase.co` |

## 3. Encrypted production backup

- `~/altus-db-recovery/encrypted/prod_20261201T015934Z_logical_bundle.tar.enc`
- sha256_enc: `835e5b9b53d4467ae6be25ee4ec9f21518545cf37dc2a01be92131b1eedcdc34`
- Decrypt round-trip: **YES**
- `pg_restore -l` TOC: **1175**
- Evidence: `backup_integrity_20261201T015934Z.txt`

## 4–9. Migrations

### Attribution fields
Stored in `assessment_sessions.attribution` **jsonb** — **no schema migration required**.

### Staging
- Rate-limit `20261113180000` already applied
- Applied: `20261201010000`, `20261201020000`
- Verified: calendar tables + RLS, rate-limit RPC, 8 preference appointments preserved

### Production
- Idempotent + recorded: `20261113180000`
- Applied: `20261201010000`, `20261201020000`
- Verified: calendar tables, `availability_published`, rate-limit RPC, 3 preference appointments preserved
- **Not applied:** live intake engine / unrelated advanced intake

## 10–12. Deploy

Deployed from clean worktree only. Aliased to `app.highwaterctl.com` and `www.highwaterctl.com`. Build machine: basic (plan-default). Status: **READY**.

## 13–14. Smoke results

| Check | Result |
|---|---|
| `/api/dev/generate-test-lead` | **404** `{"error":"Not available"}` |
| `/app/calendar` | **307** → `/login?next=%2Fapp%2Fcalendar` |
| `/app/settings/integrations/calendar` | **307** → `/login?next=%2Fapp%2Fsettings%2Fintegrations%2Fcalendar` |
| RHP life partner page | **200** |
| `/c/rhp-insurance/fl-life-consultations` | **200** |
| Empty assessment-session POST | **400** validation (not open intake) |

## Additional security

- Dev tools: `isGrowthDevToolsEnabled()` → false in production
- GA/GTM: consent defaults denied; funnel events sanitized; no assessment answer values to GA
- `RetirementAssessmentExperience` useEffect: intentional `current?.id` dependency for question_viewed — not a functional defect; no cosmetic change

## Rollback

```bash
cd ~/Projects/FinancePlatform-release-8471462
./node_modules/.bin/vercel rollback dpl_2fV3UAYjGpFwBXCAZLwsQmxWS4Mg --yes
# DB rollback only if needed: restore from
# ~/altus-db-recovery/encrypted/prod_20261201T015934Z_logical_bundle.tar.enc
# into a disposable DB first — never restore in-place without rehearsal
```

## Remaining founder actions (genuine Highwater retirement)

1. Confirm/configure native availability in Calendar UI; leave **Publish** off until you intentionally enable it
2. Counsel-approve Privacy/Terms → set `HIGHWATER_LEGAL_DOCUMENTS_STATUS=approved` only after real approval
3. Approve public consent language → `ALTUS_PUBLIC_CONSENT_APPROVED`
4. Enable retirement assessment flag / allowlist / launch gates only with explicit authorization
5. Authorize hard booking org flag + `ALTUS_APPOINTMENT_HARD_BOOKING_ENABLED` only when ready
6. Optional later: real iCloud app-specific password (not required now)
7. Do **not** enable external lead distribution, paid ads, or automated SMS/email without separate authorization

## Safeguards still on

Genuine retirement intake, public hard booking, availability publication, automated customer communications, and external lead distribution remain disabled pending founder decisions above.
