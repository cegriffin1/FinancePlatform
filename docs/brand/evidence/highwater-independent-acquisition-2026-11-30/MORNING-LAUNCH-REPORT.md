# Highwater Capital — Morning Launch Report (Gated Production)

**Target window:** December 1, 2026 · 8:00 AM Eastern  
**Report time:** 2026-11-30 (engineering deploy complete)  
**Verdict:** **GATED PRODUCTION LIVE** — retirement intake **not** activated  

---

## Deployment

| Field | Value |
|---|---|
| Production deployment ID | `dpl_BPUpPyQbMpT1BJaJC8nYrdNc4Ysk` |
| Deployed commit (authorized RC) | `3be6e7d7c442dc4f54e4cc84e18b63bc24bb6e4d` |
| Production aliases | https://www.highwaterctl.com · https://app.highwaterctl.com |
| Deployment URL | https://altus-62b1erdvu-griffinjr25-7517s-projects.vercel.app |
| Rollback deployment ID | `dpl_633bAiSqcg2ArDAvKmWdkY82GVXm` (prior branding known-good) |
| Founder preview (synthetic) | https://altus-l256u7shh-griffinjr25-7517s-projects.vercel.app/assessment/retirement |
| Preview deploy ID | `dpl_AKaM643SJ4TMZmwU9vpFub9WqkRo` (commit `4d6e361` preview helpers) |

**Not set in production (correct):**  
`NEXT_PUBLIC_HIGHWATER_RETIREMENT_ASSESSMENT_ENABLED` · `HIGHWATER_LEGAL_DOCUMENTS_STATUS=approved` · retirement allowlist entry  

---

## Working URLs

| Surface | URL | Status |
|---|---|---|
| Public homepage | https://www.highwaterctl.com | 200 — independent disclaimer live |
| Resources hub | https://www.highwaterctl.com/resources | 200 |
| Resource article | https://www.highwaterctl.com/resources/annuities/annuity-basics-contracts-and-tradeoffs | 200 |
| Assessment (public) | https://www.highwaterctl.com/assessment/retirement | 307 → unavailable (gated) |
| ALTUS retirement campaign page | https://app.highwaterctl.com/c/altus/retirement-opportunity | 404 (not allowlisted) |
| RHP life campaign | https://app.highwaterctl.com/c/rhp-insurance/fl-life-consultations | 200 — preserved |
| Automations dashboard | https://app.highwaterctl.com/app/automations | 307 → login (private) |
| Confirmation (consultation) | https://www.highwaterctl.com/assessment/retirement/confirmation/consultation | 200 · noindex |
| Sitemap | https://www.highwaterctl.com/sitemap.xml | Includes resources + life campaign |
| Founder preview assessment | https://altus-l256u7shh-griffinjr25-7517s-projects.vercel.app/assessment/retirement | UI open · synthetic |

---

## Post-deploy verification

| Check | Result |
|---|---|
| Independent branding / disclaimer | PASS — “independent educational and marketing platform” on homepage |
| RHP as Highwater default provider | PASS removed from homepage/footer/hero |
| RHP life campaign | PASS — Start consultation; RHP branding retained |
| Retirement public intake | PASS gated — unavailable + campaign 404 + `CAMPAIGN_NOT_ACTIVATED` |
| Turnstile | PASS — missing token → `403 BOT_CHECK_FAILED` |
| External / retirement lead API | PASS blocked without allowlist |
| Resources + sitemap | PASS — 21 resource URLs in sitemap |
| Automations | PASS private (login required) |
| Tenant isolation | PASS — retirement not on allowlist |
| TypeScript / regression / build | PASS pre-deploy |
| Ads budget / paid services | Unchanged |
| Unauthorized communications | None — `COMMUNICATION_PROVIDER` unset → synthetic only |

### Lead ownership (architecture)

- Highwater retirement campaign: `altus` / `retirement-opportunity` / `2f3c71dc-0e03-417c-a9e6-661b446bf29c`  
- Org UUID: `8a052a6e-50f2-4392-b309-c774c92a1d9e`  
- Default distribution: held / unassigned — **no external agency default**  
- Historical 11 ALTUS leads: preserved  

---

## Email / SMS audit

| Item | Status |
|---|---|
| Wired provider | Stub / synthetic (`StubCommunicationProvider`, `COMMUNICATION_PROVIDER` default synthetic) |
| Live transactional/marketing email | **Not configured** |
| Live SMS | **Not configured** |
| Free config completed | Synthetic adapters, consent gates, nurture definitions, automations UI |
| Remaining founder actions | Choose free-tier email provider if desired; configure SPF/DKIM/DMARC; set sender identity; SMS STOP/opt-out; set `COMMUNICATION_PROVIDER` only after approval — **no purchase without approval** |

---

## Founder preview notes

- Preview URL opens assessment UI without enabling production intake.  
- Serverless simulation cannot persist shared campaign state across functions (`Campaign not found` on raw session POST) — **full three-journey synthetic walkthrough: use local**  
  `ALTUS_DATA_MODE=simulation ALTUS_FOUNDER_ASSESSMENT_PREVIEW=true NEXT_PUBLIC_HIGHWATER_RETIREMENT_ASSESSMENT_ENABLED=true npm run dev`  
- Confirmations + resources are live on preview/prod URLs for visual QA.  
- **Secure preview:** enable Vercel Deployment Protection (password/SSO) on Preview — available without new paid SKU if plan includes it. Preview URL is currently unlisted but not password-gated.

---

## Outstanding approvals (before Dec 1 8 AM activation)

1. Counsel approval of public disclaimer + Privacy/Terms → only then `HIGHWATER_LEGAL_DOCUMENTS_STATUS=approved`  
2. Consent copy final (`highwater-public-consent-v2.1`)  
3. Append allowlist:  
   `ALTUS_PUBLIC_LAUNCH_CAMPAIGN_ALLOWLIST=rhp-insurance/fl-life-consultations,altus/retirement-opportunity`  
4. Last: `NEXT_PUBLIC_HIGHWATER_RETIREMENT_ASSESSMENT_ENABLED=true`  
5. Explicit written **activation** authorization (separate from this deploy)  
6. Optional: live email/SMS provider + Deployment Protection  

**Do not activate** until 1–5 are complete.

---

## Exact activation instructions (when authorized)

```bash
# 1) Vercel project altus → Production env
# Append (do not remove life):
ALTUS_PUBLIC_LAUNCH_CAMPAIGN_ALLOWLIST=rhp-insurance/fl-life-consultations,altus/retirement-opportunity

# 2) After genuine counsel approval only:
HIGHWATER_LEGAL_DOCUMENTS_STATUS=approved

# 3) Redeploy or wait for env propagation, then:
NEXT_PUBLIC_HIGHWATER_RETIREMENT_ASSESSMENT_ENABLED=true

# 4) Smoke: homepage CTA opens assessment; submit *TEST lead; confirm ALTUS CRM
#    org=altus, campaign=2f3c71dc-…, distribution held; life campaign still works
```

### Intake-only rollback

```
ALTUS_PUBLIC_LAUNCH_CAMPAIGN_ALLOWLIST=rhp-insurance/fl-life-consultations
NEXT_PUBLIC_HIGHWATER_RETIREMENT_ASSESSMENT_ENABLED=false
```

### Full site rollback

```bash
npx vercel rollback https://altus-mbmq86teh-griffinjr25-7517s-projects.vercel.app --yes
# dpl_633bAiSqcg2ArDAvKmWdkY82GVXm
```

---

## Screenshots

- `screenshots/` (homepage live disclaimer + prior journey evidence under restore/walkthrough)  
- Live homepage verified: independent disclaimer; CTA “Learn About the Retirement Assessment”  

---

## Critical blockers

**None for gated engineering deploy.**  

**Activation blockers (expected):** counsel/consent/allowlist/enable flag not set — correct until founder authorizes Dec 1 morning activation.
