# Highwater Capital — Retirement Assessment Final Activation Package

**Date:** 2026-11-30  
**Production deploy:** `dpl_5kSB7ZPRAca9bDCy7LxEjZpqM14r` (`e8a3b55`)  
**Status:** Preparation only — **NOT activated**  
**Advertising budget:** $0 (unchanged)  
**Turnstile:** remains required (do not disable)

---

## Business architecture (confirmed)

| Layer | Role |
|---|---|
| **Highwater Capital** | Customer acquisition / marketing brand (educational website + assessment) |
| **ALTUS** | Multi-tenant CRM, analytics, lead management platform |
| **RHP Insurance** | Proposed **first receiving agency** for regulated insurance consultations |

Educational retirement acquisition (Highwater) is distinct from regulated insurance solicitation/advice (licensed agency). Copy and consent must keep that distinction.

---

## 1. Proposed receiving agency

**RHP Insurance** (`rhp-insurance`)  
Org UUID: `e8709777-2a2d-4306-b7bd-0444acc60cf8`  
Active organization members: **2** (agent access present; assign licensed producers before go-live)

Preserve existing life campaign (do not modify):

| Field | Value |
|---|---|
| Slug | `rhp-insurance/fl-life-consultations` |
| Campaign UUID | `476fe41f-de16-4d5c-a969-5e5f605e9176` |
| Template | `florida-life-insurance-consultation-v1` |
| Leads (count) | 4 |
| Status | published — **keep live** |

---

## 2. Existing Highwater/ALTUS retirement campaign (audit — do not activate as RHP intake)

| Field | Value |
|---|---|
| Org | `altus` (`8a052a6e-50f2-4392-b309-c774c92a1d9e`) |
| Slug | `retirement-opportunity` |
| **Campaign UUID** | `2f3c71dc-0e03-417c-a9e6-661b446bf29c` |
| Durable template key today | `retirement-opportunity-v1` (code path stamps **v2** for new direct sessions) |
| Status | `published` in DB but **publicly blocked** (not on allowlist; homepage CTA gated) |
| Existing leads | **11** — leave in place; **do not transfer** to RHP without separate authorization |
| Role going forward | Historical / platform reference — **not** the proposed RHP receiving campaign |

---

## 3. Proposed RHP retirement consultation campaign (draft — not inserted)

| Field | Proposed value |
|---|---|
| Receiving agency | RHP Insurance |
| Org slug | `rhp-insurance` |
| **Campaign slug** | `fl-retirement-consultations` |
| Campaign UUID | **TBD** — assigned on draft insert |
| Assessment | **`retirement-opportunity-v2`** (20-question Highwater journey) |
| Status until activation | `draft` |
| Public URL (after publish) | `https://app.highwaterctl.com/c/rhp-insurance/fl-retirement-consultations` |
| Homepage entry | Highwater `/assessment/retirement` (enable flag) routed to this campaign **or** allowlisted slug — founder chooses wiring at activation |

Dry-run prepare (no write until confirm):

```bash
node scripts/ops/prepare-prod-rhp-retirement-campaign.mjs
# inserts draft only when:
ALTUS_PROD_ORG_PROVISION_CONFIRM=YES node scripts/ops/prepare-prod-rhp-retirement-campaign.mjs
```

Safety: does not touch life campaign; does not change allowlist; remains draft.

**Alternate (not recommended for homepage v2):** prior short form `fl-retirement-annuity-consultations` + `florida-retirement-annuity-consultation-v1` — keep for annuity-specific landing pages if needed later.

---

## 4. Authorized service scope (proposed)

**In scope (subject to licensing verification):**

- Educational retirement opportunity assessment (`retirement-opportunity-v2`)
- Florida retirement consultation requests with a licensed RHP insurance professional
- Fixed / fixed indexed annuity **education** and consultation where RHP holds authority

**Out of scope until separately authorized:**

- Variable annuities, securities, investment advisory
- Multi-state solicitation beyond verified appointments
- Representing Highwater Capital or ALTUS as a licensed insurance agency
- Live paid advertising / budget increases

---

## 5. Eligible states (proposed initial)

| Phase | States |
|---|---|
| **Initial activation** | **Florida only** (align with RHP FL life evidence + FL appointments) |
| Assessment UI today | All US states + DC selectable in v2 — **must constrain to FL** (or verified states) before public enable |
| Future subscribers | Configurable per-org territory / license routing via ALTUS (`ConfigurableLeadRoutingService` + agent territories) |

Founder action: decide FL-only hard gate vs multi-state after appointment proof.

---

## 6. Verified licensing evidence (reuse + gaps)

### Reuse from RHP FL life (already used for live life intake)

| Control | Env / evidence | Status for **life** | Status for **retirement/annuity** |
|---|---|---|---|
| Agency FL life license | `ALTUS_FL_LIFE_LICENSE_VERIFIED` | Verified for life path | Reuse agency license file; **re-confirm** scope covers retirement products |
| Life appointments | `ALTUS_FL_LIFE_APPOINTMENTS_VERIFIED` | Verified for life | Does **not** cover annuity appointments |
| Life consent | `ALTUS_PUBLIC_CONSENT_APPROVED` | Approved for life | Does **not** authorize retirement/annuity |
| Life Approval C | Prior founder life authorization | Life only | **Does not** authorize this campaign |

### Additional outstanding for retirement / annuity

| Requirement | Evidence / action |
|---|---|
| Fixed annuity / annuity line authority (agency + producing agents) | Document + set `ALTUS_FL_ANNUITY_AUTHORITY_VERIFIED=true` only after verification |
| Carrier annuity appointments for products discussed | Document + `ALTUS_FL_ANNUITY_APPOINTMENTS_VERIFIED=true` |
| Annuity training / CE where required | Document + `ALTUS_FL_ANNUITY_TRAINING_VERIFIED=true` |
| Retirement consultation consent copy | Approve + `ALTUS_PUBLIC_RETIREMENT_CONSENT_APPROVED=true` |
| Highwater Privacy / Terms (if Highwater-owned surface remains the public host) | Counsel approval + `HIGHWATER_LEGAL_DOCUMENTS_STATUS=approved` |
| Highwater public consent version | Finalize `highwater-public-consent-v2.1` (UI still draft-labeled) |
| Data sharing / matching consent | Confirm copy for sharing with RHP |
| Data retention schedule | Written retention + deletion process |
| Advertising | Keep `ALLOW_LIVE_AD_PUBLISH=false`; budget $0 |
| Agent schedules | Busy blocks / availability for confirmed bookings |

**Compliance note:** Life path ≠ Highwater counsel gate. RHP annuity template uses annuity flags. A Highwater-hosted `retirement-opportunity-v2` surface currently evaluates the **Highwater legal/consent** branch unless counsel/product gates are satisfied. Confirm with counsel whether activation is (A) Highwater educational host + RHP receiving, (B) RHP-tenant campaign URL only, or (C) both.

---

## 7. Exact production environment changes (only after written activation approval)

**Append** allowlist (never replace life):

```
ALTUS_PUBLIC_LAUNCH_CAMPAIGN_ALLOWLIST=rhp-insurance/fl-life-consultations,rhp-insurance/fl-retirement-consultations
```

**Then** (order matters — legal/licensing first):

```
# If Highwater hosts the public assessment surface:
HIGHWATER_LEGAL_DOCUMENTS_STATUS=approved          # only after genuine counsel approval
ALTUS_PUBLIC_CONSENT_APPROVED=true                 # if still required for consent language path

# RHP retirement / annuity authority (when insurance consultation in scope):
ALTUS_PUBLIC_RETIREMENT_CONSENT_APPROVED=true
ALTUS_FL_ANNUITY_AUTHORITY_VERIFIED=true
ALTUS_FL_ANNUITY_APPOINTMENTS_VERIFIED=true
ALTUS_FL_ANNUITY_TRAINING_VERIFIED=true

# Public CTA / route open (last):
NEXT_PUBLIC_HIGHWATER_RETIREMENT_ASSESSMENT_ENABLED=true
```

**Do not change:** Turnstile keys/mode (keep real keys; never `off` while launch open), Ads budgets, life allowlist entry, life consent/license flags unless separately authorized.

**Campaign publish:** draft → `published` under change control after env gates.

---

## 8. Founder preview — access & isolation

| Check | Result |
|---|---|
| Preview URL renders assessment shell | Yes — `ALTUS_FOUNDER_ASSESSMENT_PREVIEW` on non-production |
| Preview → production leads | **Blocked** (`LAUNCH_GATE_CLOSED` / not allowlisted) |
| Preview → customer PII exposure | No production CRM browse via preview |
| Genuine conversion metrics | Synthetic/`*TEST`/`@example.invalid` excluded in funnel metrics module |
| **Genuinely access-controlled?** | **Partial — FAIL for “founder-only”** if preview URL is unlisted but public. Preview is guessable/shareable without Vercel Deployment Protection |

**Required before treating preview as secure founder-only:**

1. Enable **Vercel Deployment Protection** (password or SSO) on Preview deployments — no new paid service if already on plan  
2. Or restrict preview to local simulation only  
3. Never set production `NEXT_PUBLIC_HIGHWATER_RETIREMENT_ASSESSMENT_ENABLED` for demos  

Branch / CRM / scheduling acceptance remains covered by automated suites (5 objectives, stale prune, appointment **requested ≠ confirmed**, cancel releases preference slot, busy-block filtering). Public consumer cancel API remains CRM/operator-side (known gap from branding report).

---

## 9. Scheduling (activation expectations)

| Behavior | Status |
|---|---|
| Preference / request | `status: requested` — **not** a confirmed booking |
| Confirmed reservation | Separate confirm path + busy-block revalidation |
| Duplicate preference prevention | Verified in unit tests |
| Cancel → slot release (preference) | Verified in unit tests |
| Reschedule | Operator/CRM workflow; treat as cancel preference + new request unless confirm API used |
| ICS | Confirmed/booked flows via `/api/public/appointment-ics` |
| Consumer messaging | Must say **request** until confirmed |

---

## 10. Final activation instructions (when authorized)

1. Insert RHP draft campaign (`ALTUS_PROD_ORG_PROVISION_CONFIRM=YES` …) → record **new UUID**  
2. Complete licensing/consent/counsel checklist; obtain written activation approval  
3. Assign licensed agents + schedules on RHP org  
4. Apply env changes (section 7) — allowlist append first; enable flag last  
5. Publish campaign; smoke-test FL synthetic lead with Turnstile; confirm CRM under RHP, not altus historical  
6. Verify life campaign still 200 + submit path  
7. Verify funnel excludes `*TEST` / `@example.invalid`

### Rollback intake (without full site rollback)

```
# Remove retirement from allowlist; keep life
ALTUS_PUBLIC_LAUNCH_CAMPAIGN_ALLOWLIST=rhp-insurance/fl-life-consultations

# Close Highwater assessment CTA/route
NEXT_PUBLIC_HIGHWATER_RETIREMENT_ASSESSMENT_ENABLED=false
# or unset

# Optional kill switch (also closes life — use only if necessary)
# HIGHWATER_PUBLIC_LAUNCH=closed
```

### Full site rollback (preserves prior branding + life)

```bash
npx vercel rollback https://altus-mbmq86teh-griffinjr25-7517s-projects.vercel.app --yes
# dpl_633bAiSqcg2ArDAvKmWdkY82GVXm
```

---

## 11. Founder sign-off block (sign only when ready to activate)

I authorize public retirement consultation intake for RHP Insurance after verifying this package.

- Receiving agency: RHP Insurance — Yes / No  
- Campaign slug: `rhp-insurance/fl-retirement-consultations` — Yes / No  
- Campaign UUID recorded: _______________  
- Eligible states: FL only / Other: _______________  
- Annuity authority / appointments / training verified: Yes / No / N/A (education-only)  
- Counsel Privacy/Terms approved (if Highwater host): Yes / No / N/A  
- Retirement consent approved: Yes / No  
- Allowlist append authorized (life preserved): Yes / No  
- Enable `NEXT_PUBLIC_HIGHWATER_RETIREMENT_ASSESSMENT_ENABLED`: Yes / No  
- Ads budget remains $0: Yes  
- Turnstile remains enforced: Yes  

Founder: _______________ Date: _______________

---

## Non-goals (this package)

- No retirement intake activation  
- No legal flag changes without genuine approval  
- No Turnstile disable  
- No advertising budget changes  
- No paid service purchases  
- No transfer of the 11 historical `altus/retirement-opportunity` leads to RHP  
- No modification of live RHP life intake  
