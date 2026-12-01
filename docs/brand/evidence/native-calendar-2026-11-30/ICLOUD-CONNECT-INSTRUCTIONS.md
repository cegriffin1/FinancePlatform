# Connect Apple iCloud to ALTUS (when you are ready)

**Settings URL (production):**  
https://app.highwaterctl.com/app/settings/integrations/calendar

**Settings URL (local):**  
http://localhost:3000/app/settings/integrations/calendar

**Native calendar (no iCloud required):**  
https://app.highwaterctl.com/app/calendar

---

## Important

- Native ALTUS scheduling and availability work **without** iCloud.
- iCloud is optional for conflict detection and writing consultation events.
- Use an **app-specific password** only. Never enter your primary Apple Account password.
- Credentials are sealed server-side (`PROVIDER_CREDENTIAL_ENCRYPTION_KEY`) and never returned to the browser after submit.
- Until you connect, use **Connect simulated iCloud** in non-production (or when `ALTUS_ICLOUD_SIMULATION` is allowed) for discovery/test/sync practice.

---

## Step-by-step — real Apple Account

1. Sign in to ALTUS and open  
   **https://app.highwaterctl.com/app/settings/integrations/calendar**
2. On [appleid.apple.com](https://appleid.apple.com) go to **Sign-In and Security → App-Specific Passwords**.
3. Generate a password labeled **ALTUS Calendar**.
4. In ALTUS, enter:
   - Apple Account email  
   - The app-specific password (`xxxx-xxxx-xxxx-xxxx`)
5. Click **Connect real iCloud**.
6. Under discovered calendars, set **Write calendar** to **Highwater Capital Consultations** (auto-selected when present).
7. Check the calendars that should block availability under **Conflict calendars**.
8. Click **Save calendar selection**.
9. Click **Test connection** — status should show healthy.
10. Click **Synchronize** — note last sync time and busy-block count.
11. Optionally create a native appointment in **/app/calendar** and confirm sync status on the lead.

## Disconnect / reconnect

- **Disconnect** clears the sealed credential ref from ALTUS.
- To reconnect, generate a new app-specific password if needed and repeat Connect.

## Production env checklist

| Variable | Purpose |
|---|---|
| `PROVIDER_CREDENTIAL_ENCRYPTION_KEY` | AES seal for real iCloud app-specific password (≥16 chars) |
| `ALTUS_APPOINTMENT_HARD_BOOKING_ENABLED` | Public hard booking (keep off until authorized) |
| `ALTUS_ICLOUD_SIMULATION` | Optional; do not enable on production for real ops |

Retirement public intake flags remain separate and unchanged by calendar setup.
