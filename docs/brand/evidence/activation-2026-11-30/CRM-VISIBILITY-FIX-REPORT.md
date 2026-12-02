# CRM visibility fix — confirmed appointment without CRM lead

**Date:** 2026-12-02  
**Incident:** Founder completed Highwater retirement assessment (~07:30 ET) and saw “Your consultation has been scheduled,” but the lead was not visible in ALTUS CRM.

## Production evidence (founder’s submissions)

| Lead (redacted) | Name | Created (UTC) | Appt (redacted) | Agent | Outcome |
|---|---|---|---|---|---|
| `278d313f-…` | Incognito Test | 12:30:55 | `1bdc22b5-…` Dec 3 16:00Z | Alex | Persisted; **hidden from CRM by test-name filter** |
| `3adb7b43-…` | CJ Griffin | 12:34:26 | `c9eaab94-…` Dec 4 14:00Z | Alex | Persisted; campaign correct; stage stuck at NURTURE; `assigned_to` unset |

Both leads: org ALTUS (`8a052a6e-…`), campaign Retirement Opportunity (`2f3c71dc-…`), sessions completed.

## Root cause

1. **Primary:** `isLeadVisibleToAgent` hid *all* synthetic/test inquiries (last name ending in `TEST`) from **every** CRM user, including unrestricted founders. The ~07:30 ET submission used last name `Test`.
2. **Secondary:** Hard booking only set `leads.status = working` and did **not** set `crm_pipeline_stage = APPOINTMENT_SET` or `assigned_to` (organization member id).
3. **Secondary:** `mapDurableLead` did not map `crm_pipeline_stage` → `pipeline_stage`, so Pipeline board defaulted booked leads to NEW.
4. **Secondary:** CRM list APIs did not hydrate `lead_appointments`, so inventory “Appointments” attention filters stayed empty.
5. **False-confirmation risk:** API returned `confirmed: true` after appointment insert even if CRM lead sync failed; `assigned_to` incorrectly used profile UUID (FK is `organization_members.id`).

## Fix

- Founders (`allowedCampaignIds === null`) see authorized Highwater leads including synthetic; restricted agents (Norge/Alex) still exclude synthetic and stay campaign-scoped.
- Hard book verifies lead existence, writes `APPOINTMENT_SET` + member `assigned_to`, verifies appointment+lead, rolls back appointment on CRM sync failure, and returns recoverable `PERSISTENCE_ERROR` (no silent preference fallback).
- CRM/list/detail hydrate appointments; `pipeline_stage` mapped from `crm_pipeline_stage`; agent label derived from confirmed appointment.

## Recovery of founder test submissions

Both founder leads classified `compliance.test_inquiry` + `exclude_from_conversion_reporting`, appointments cancelled to release availability, CRM stage/assignment reconciled for audit visibility. Unrelated genuine leads untouched.

## Acceptance

Post-deploy: synthetic browser journey must confirm appointment **and** show the same lead in inventory, detail, pipeline, and calendars for founder; restricted agents see only non-synthetic campaign leads.
