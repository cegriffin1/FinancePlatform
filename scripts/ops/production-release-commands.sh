#!/usr/bin/env bash
# Exact CLOSED-GATE production release commands — DO NOT RUN until founder approval.
set -euo pipefail
PROD_REF="ljglwkijdwcawckltavz"
STAGING_REF="xrxikvktrngmbiavhwlp"
PSQL="${HOME}/altus-db-recovery/tools/mamba_root/envs/pg17/bin/psql"

cat <<'DOC'
============================================================
CLOSED-GATE PRODUCTION SEQUENCE — RHP FL Life
Production app: Vercel project `altus` (NOT altus-staging)
Production DB:  ljglwkijdwcawckltavz
============================================================

PRECONDITIONS (founder):
- HIGHWATER_PUBLIC_LAUNCH remains closed/absent through migrate+deploy+smoke
- Real Cloudflare Turnstile keys (NOT 1x/2x test keys) on Vercel `altus`
- ALTUS_FOUNDER_ALERT_WEBHOOK_URL = founder Discord/Slack webhook
- ALTUS_PUBLIC_LAUNCH_CAMPAIGN_ALLOWLIST=rhp-insurance/fl-life-consultations
- For RHP FL life intake ONLY (tenant Privacy/Terms path):
  - ALTUS_PUBLIC_CONSENT_APPROVED=true
  - ALTUS_FL_LIFE_LICENSE_VERIFIED=true
  - ALTUS_FL_LIFE_APPOINTMENTS_VERIFIED=true
- HIGHWATER_LEGAL_DOCUMENTS_STATUS=approved is REQUIRED for Highwater-owned
  retirement / non-life public intake — NOT required to keep authorized
  RHP FL life intake open. Never set approved without counsel sign-off.
- Prod backup/PITR confirmed
- RHP org provisioned (prepare-prod-rhp-org.mjs with CONFIRM=YES)

1) Identity preflight
   unset PGHOST PGPORT PGUSER PGPASSWORD PGDATABASE DATABASE_URL
   export PGPASSWORD="$(cat /path/to/PRODUCTION_db_password.secret)"  # NOT staging
   HOST=db.ljglwkijdwcawckltavz.supabase.co
   # ABORT if host/output contains xrxikvktrngmbiavhwlp
   psql "host=$HOST ..." -Atc "select current_database();"

2) Migrations (prod DB only) — single transactions
   - 20261113180000_rate_limit_buckets.sql
   - 20261114010000_ops_alert_events.sql
   - NOTIFY pgrst, 'reload schema';
   - record schema_migrations versions

3) Closed-gate deploy (Vercel project altus ONLY)
   - Confirm .vercel/project.json projectName=altus
   - Confirm HIGHWATER_PUBLIC_LAUNCH closed/absent
   - npx vercel deploy --prod --yes

4) Smoke (launch still CLOSED)
   - POST /api/public/leads → 403 LAUNCH_GATE_CLOSED
   - rate_limit_buckets + ops_alert_events exist
   - Turnstile configured=true via staging-equivalent ops check or controlled probe

5) Separate activation approval (NOT this checkpoint)
   - Publish only rhp-insurance/fl-life-consultations
   - Set HIGHWATER_PUBLIC_LAUNCH=open
   - Allowlist must already be RHP-only

6) Shutdown / rollback
   - Set HIGHWATER_PUBLIC_LAUNCH=closed (or remove)
   - vercel rollback <prior-deployment>
   - Prefer leave DB tables; drop only if required
============================================================
DOC
