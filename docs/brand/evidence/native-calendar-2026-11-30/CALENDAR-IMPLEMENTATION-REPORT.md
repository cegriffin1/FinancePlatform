# Native ALTUS Calendar + iCloud Integration — Implementation Report

**Date:** 2026-11-30  
**Git commit:** `05dc2e8` — `feat: add native ALTUS calendar management and gated iCloud CalDAV`  
**Prior production deploy (still live until redeploy):** `dpl_2fV3UAYjGpFwBXCAZLwsQmxWS4Mg`  
**Production deploy this session:** blocked here (SSH/GitHub auth + Vercel CLI fetch failed from agent environment) — push `05dc2e8` and `vercel --prod` from your machine  
**Scope authorized:** Calendar management implementation, testing, gated production deploy  
**Not authorized / not enabled:** Retirement intake, hard appointment booking, fabricated availability

---

## Completed

| Area | Status |
|---|---|
| Audit of existing preference/ICS/slots stack | Done — reused |
| Migration `20261201010000_native_calendar_scheduling.sql` | Added |
| Availability engine (hours − busy − blocks − buffers − notice) | Done |
| `/app/calendar` month/week/day/list + settings + blocks | Done |
| `/app/settings/integrations/calendar` | Done |
| Native + iCloud CalDAV (connect/test/select/sync/disconnect) | Done (awaiting founder credentials) |
| Google / Microsoft | Explicitly labeled future |
| Credential sealing via `PROVIDER_CREDENTIAL_ENCRYPTION_KEY` | Done |
| Q25 passes `organizationSlug` into slot engine | Done |
| Educational demo remains illustrative-only | Preserved |
| Hard booking gate (`ALTUS_APPOINTMENT_HARD_BOOKING_ENABLED` + org flag) | Default **off** |
| CRM lead appointment panel | Done |
| Founder alerts: appointment_request/confirmed/cancelled + calendar_sync_failure | Done |
| ICS download | Preserved |
| RHP life campaign | Untouched |

---

## URLs

- Calendar: `/app/calendar` → `https://app.highwaterctl.com/app/calendar`
- Integrations: `/app/settings/integrations/calendar` → `https://app.highwaterctl.com/app/settings/integrations/calendar`

---

## Exact iCloud setup (founder)

1. appleid.apple.com → Sign-In and Security → **App-Specific Passwords** → generate for “ALTUS Calendar”.  
2. Do **not** use your primary Apple Account password.  
3. In ALTUS Calendar Integrations: enter Apple Account email + app-specific password → **Connect iCloud**.  
4. Select write calendar **Highwater Capital Consultations** (auto-selected when discovered).  
5. Select conflict calendars → Save → **Test connection** → **Synchronize**.  
6. Confirm last sync time and health = healthy.

Required env (production):

- `PROVIDER_CREDENTIAL_ENCRYPTION_KEY` (≥16 chars, AES-GCM) — already used for ad providers  
- Do **not** set `ALTUS_APPOINTMENT_HARD_BOOKING_ENABLED=true` until you authorize hard booking  
- Leave retirement enable flag unchanged

---

## Availability configuration

Managed in `/app/calendar`:

- Time zone, working hours (defaults Mon–Fri 09–12 + 13–17), duration 30/60  
- Buffer, min notice, max advance days, holiday dates, manual/vacation blocks  
- Org hard-booking toggle (still requires env gate)

---

## Modes

| Mode | Behavior |
|---|---|
| Educational demo | Illustrative slots only; no CRM; no calendar writes |
| Preference (default live) | Real availability list when org known; saves `requested` preference; `confirmed: false` |
| Hard booking | Only when env + org flags on; reserves ALTUS then best-effort iCloud PUT |

---

## Tests (this review)

- `availabilityEngine` · `caldavClient` · `calendar-booking` · `consultationBooking` · `appointment-request` · permissions · ICS  
- TypeScript: clean  
- Hard booking simulation: create → conflict → cancel + founder alerts observed

---

## Awaiting founder

1. `git push` commit `05dc2e8` and run production deploy (`npx vercel --prod` or CI).  
2. Apply migration `20261201010000_native_calendar_scheduling.sql` to production Supabase.  
3. Confirm `PROVIDER_CREDENTIAL_ENCRYPTION_KEY` present in production (≥16 chars).  
4. Connect iCloud with app-specific password at `/app/settings/integrations/calendar`.  
5. Select Highwater Capital Consultations + conflict calendars; Test; Synchronize.  
6. Optionally authorize hard booking later (`ALTUS_APPOINTMENT_HARD_BOOKING_ENABLED` + org toggle) — separate.  
7. Do **not** enable retirement intake in this change set.  
8. Capture desktop/mobile screenshots after deploy + login (agent could not authenticate to `/app`).

---

## Rollback

1. Redeploy prior Ready deployment `dpl_2fV3UAYjGpFwBXCAZLwsQmxWS4Mg` **or** revert calendar commit.  
2. Disconnect iCloud in settings (clears sealed credential_ref).  
3. Keep `ALTUS_APPOINTMENT_HARD_BOOKING_ENABLED` unset.  
4. Migration is additive — tables can remain unused safely.
