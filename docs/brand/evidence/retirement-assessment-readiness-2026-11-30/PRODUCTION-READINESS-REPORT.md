# Highwater Capital — Retirement Assessment Production Readiness

**Date:** 2026-11-30  
**Status:** Engineering release candidate ready — **NOT deployed / NOT activated**  
**Preserves:** Live branding `dpl_633bAiSqcg2ArDAvKmWdkY82GVXm` (`f4438e5`), RHP FL life intake, GSC, Ads attribution

---

## Verdict

Retirement-opportunity-v2 is acceptance-tested across all five objectives, Turnstile is hardened (missing / invalid / expired / replay / fail-closed on launch), the homepage CTA is **gated** so visitors are not sent into an unauthorized broken submit path, and ALTUS campaign funnel reporting excludes synthetic leads.

**Do not deploy or enable retirement lead collection without explicit founder approval.**

---

## 1. Branch acceptance (all objectives)

Automated suite: `src/application/retirement/retirementBranchAcceptance.test.ts`

| Objective | Path persisted to CRM | Stale prune |
|---|---|---|
| GROW | Yes — accumulation branch keys | Removes income keys |
| INCOME | Yes — income branch keys | Removes accumulation keys |
| PROTECT | Yes — accumulation branch keys | Yes |
| BALANCE (Income + Protection) | Yes — mixed branch | Yes |
| LEGACY | Yes — no DYNAMIC_BRANCH rows | Clears branch keys |

Also verified:

- Objective change INCOME → GROW clears `income_start` / `desired_monthly_income` via `persistAnswer` + `pruneStaleBranchAnswers`
- Lead stores `quiz_version=v2`, `assessment_definition_id=retirement-opportunity-v2`, consent, UTM attribution, campaign binding
- Complete synthetic CRM record shape (personal / financial / objectives / priorities / consent / attribution)

Supporting: `retirementOpportunityV2.test.ts`, `pruneStaleBranchAnswers.test.ts`, `retirement-crm.test.ts`

---

## 2. Production security (Turnstile)

| Case | Result |
|---|---|
| Missing token when required | Reject |
| Unconfigured keys when required | `BOT_PROTECTION_UNAVAILABLE` |
| Cloudflare test keys + launch open | Reject |
| Invalid / expired (`timeout-or-duplicate`) | Reject |
| Replayed token (same process) | Reject after first success |
| `ALTUS_TURNSTILE_MODE=off` while launch open | Still **required** (never disable prod security) |
| Synthetic HMAC requests | Exempt (staging only) |
| `/api/public/leads` | Server `verifyTurnstileToken` before persistence |

Local simulation may use Turnstile off **only** when launch is closed / isolated. Production must keep real site+secret keys (non-`1x`/`2x`/`3x` test prefixes) on Vercel project `altus`.

---

## 3. Funnel reporting

- Campaign detail **Live funnel** tab: retirement campaigns show visitors → starts → completes → consented leads (tests excluded) → appointment **requests** vs **confirmed/scheduled**
- Acquisition sources listed from genuine leads only
- Module: `src/application/analytics/retirementFunnelMetrics.ts` (+ unit test excluding `@example.invalid` / `*TEST`)

---

## 4. Scheduling

Verified by `appointment-request.test.ts` + calendar busy-block suite:

- Preference requests are **not** confirmed bookings (`status: requested`, messaging honest)
- Duplicate preference prevention
- Cancelled request releases slot for a new preference
- Busy-block filter + revalidation before confirm
- ICS generation path exists (`/api/public/appointment-ics`) for confirmed/booked flows
- Architecture prepared for future iCloud free/busy via `calendarBusyBlocks`

---

## 5. CTA gate (no broken journey)

| Flag | Homepage primary CTA | `/assessment/retirement` |
|---|---|---|
| unset / false (default) | Scrolls to education `#retirement-assessment` — **does not** open lead journey | Redirects to `/assessment/unavailable` in production data mode |
| `NEXT_PUBLIC_HIGHWATER_RETIREMENT_ASSESSMENT_ENABLED=true` | Opens assessment | Assessment UI (still subject to allowlist + legal gates) |

Staging Supabase + local `ALTUS_DATA_MODE=simulation` may still open the assessment for engineering without production activation.

---

## 6. Exact activation identity

| Field | Value |
|---|---|
| Organization slug | `altus` |
| Campaign slug | `retirement-opportunity` |
| Assessment key | `retirement-opportunity-v2` |
| Sim/direct campaign factory | `ensureDirectRetirementCampaign()` |
| Production durable campaign ID | **Founder must confirm** in ALTUS after provisioning (not invented here) |

### Outstanding founder / counsel requirements (retirement)

1. Confirm RHP/Highwater licensing & appointment authority for retirement consultations (separate from FL life flags).  
2. Counsel approval of Highwater Privacy/Terms → only then `HIGHWATER_LEGAL_DOCUMENTS_STATUS=approved`.  
3. Consent copy finalized for Highwater public path (`highwater-public-consent-v2.1` currently draft-labeled).  
4. Add `altus/retirement-opportunity` to production `ALTUS_PUBLIC_LAUNCH_CAMPAIGN_ALLOWLIST` **without removing** `rhp-insurance/fl-life-consultations`.  
5. Set `NEXT_PUBLIC_HIGHWATER_RETIREMENT_ASSESSMENT_ENABLED=true` after gates above.  
6. Verify Turnstile hostnames include www + app; production keys real (not Cloudflare test keys).  
7. Training / advertising authorization as applicable — **no budget changes in this RC**.  
8. Explicit deploy approval, then separate explicit **activation** approval.

### Must remain true

- Life allowlist entry preserved  
- No false legal approval  
- No unauthorized retirement/annuity campaign publish  
- No Ads budget changes  

---

## 7. Deploy vs activate

| Step | Action |
|---|---|
| A. Engineering RC | Commit ready; **await deploy approval** |
| B. Deploy (optional) | Ship gated UI (CTA does not open intake) + CRM/funnel/security |
| C. Activate (separate) | Founder sets public enable flag + allowlist + legal — only then CTA opens assessment |

### Deploy (after approval)

```bash
# Confirm project altus; do NOT set retirement enable flag yet
npx vercel deploy --prod --yes
```

### Rollback

```bash
npx vercel rollback https://altus-mbmq86teh-griffinjr25-7517s-projects.vercel.app --yes
# or prior known-good branding: altus-65t54ue94
```

Life intake rollback target remains the last known-good production deployment for `/c/rhp-insurance/fl-life-consultations`.

---

## Evidence

- Branch + CRM + Turnstile + funnel unit results: see test commands below  
- Prior UI screenshots: `docs/brand/evidence/retirement-assessment-restore-2026-11-30/screenshots/`  
- This report directory: `docs/brand/evidence/retirement-assessment-readiness-2026-11-30/`

### Test / build commands executed

```
npx tsc --noEmit
npx vitest run src/application/retirement/retirementBranchAcceptance.test.ts \
  src/infrastructure/security/turnstile.test.ts \
  src/application/analytics/retirementFunnelMetrics.test.ts \
  … (related retirement/appointment/crm suites)
npx next build
```

---

## Remaining engineering notes

- Authenticated ALTUS CRM **browser** screenshots of a durable staging lead still recommended on staging after synthetic arm + real Turnstile.  
- Question-level abandonment dashboard uses first-party funnel events; durable Supabase aggregation should be confirmed on staging before treating production metrics as complete.  
- Production durable campaign UUID for `retirement-opportunity` must be recorded at provisioning time.
