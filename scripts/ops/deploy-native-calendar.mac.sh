#!/usr/bin/env bash
# Run on your Mac (this agent environment cannot resolve github.com via SSH DNS).
# Non-destructive: no force-push. Does not enable retirement intake or hard booking.
set -euo pipefail
cd "$(dirname "$0")/../.."

echo "== Verify remotes / branch =="
git remote -v
git branch --show-current
git log --oneline 05dc2e8^..HEAD | head -20

echo "== Push feature branch (no force) =="
git push -u origin HEAD

echo "== Optional: open PR or merge to production branch per your process =="
echo "Then deploy production:"
echo "  npx vercel --prod --yes"
echo "Or promote via Vercel dashboard after CI."

echo "== Apply calendar migrations to staging first, then production =="
echo "Review:"
echo "  supabase/migrations/20261201010000_native_calendar_scheduling.sql"
echo "  supabase/migrations/20261201020000_calendar_availability_published.sql"
echo "Backup production DB, then:"
echo "  npx supabase db push   # or your approved migration runner"
echo "Confirm tables: organization_calendar_settings, organization_calendar_connections,"
echo "  organization_calendar_busy_blocks, organization_availability_blocks"

echo "== Post-deploy verify =="
echo "  https://app.highwaterctl.com/app/calendar"
echo "  https://app.highwaterctl.com/app/settings/integrations/calendar"
echo "Do NOT set NEXT_PUBLIC_HIGHWATER_RETIREMENT_ASSESSMENT_ENABLED"
echo "Do NOT set ALTUS_APPOINTMENT_HARD_BOOKING_ENABLED"
echo "Do NOT set availability_published until you confirm hours"
