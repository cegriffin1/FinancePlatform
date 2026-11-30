# Highwater Capital — Master Website Redesign (Gated Deploy)

**Date:** 2026-11-30  
**Authorization:** Founder-authorized implementation + gated production deploy  
**Retirement intake:** **NOT activated**

---

## Website

| Item | Value |
|---|---|
| Public URL | https://www.highwaterctl.com |
| App URL | https://app.highwaterctl.com |
| Prior production deploy | `dpl_BPUpPyQbMpT1BJaJC8nYrdNc4Ysk` (`3be6e7d`) |
| Rollback deploy | `dpl_BPUpPyQbMpT1BJaJC8nYrdNc4Ysk` (pre-redesign gated) · branding known-good `dpl_633bAiSqcg2ArDAvKmWdkY82GVXm` |
| Release commits | `da0cd6c` redesign · `29e67ef` hero CTA hotfix |
| Current production deployment | **`dpl_62YyJchK4BDBrULTtyRMkcbS9D9Q`** (`29e67ef`) |
| Prior redesign deploy | `dpl_56zFLpdZyEVHC2fqcAU6sL4LS6PB` (`da0cd6c`) |

### Removed
- Entire “PRIMARY RETIREMENT ASSESSMENT” placeholder section (card, wallet icon, blank/navy CTA block)
- Six-question homepage interest quiz (`ConsumerDiscoveryQuiz` removed from homepage)
- Homepage / topic-page RHP-as-default provider framing (topic pages no longer render `RhpPartnerPage`)
- Customer-facing ALTUS CRM / allowlist / founder-authorization / engineering readiness copy on Highwater public surfaces

### Homepage structure (new)
1. Premium nav  
2. Cinematic hero (preserved imagery; updated hierarchy/copy)  
3. Interactive retirement priorities  
4. Embedded full retirement assessment (gated educational alternative until enable flag)  
5. Three-step journey  
6. Interactive retirement savings calculator  
7. Featured educational resources  
8. FAQ accordion  
9. Final CTA  
10. Premium footer  

### Dynamic interactions
- Hero ken burns (existing) + rise animations  
- Priority expand/collapse  
- FAQ accordion  
- Calculator chart updates  
- Smooth anchor scrolling  
- Mobile sticky CTA  
- Card hover elevation  

---

## Assessment

| Surface | Status |
|---|---|
| Embedded homepage `#retirement-assessment` | Implemented — full `retirement-opportunity-v2` when enabled; polished educational alternative when gated |
| Standalone `/assessment/retirement` | Preserved |
| Five branches | Unit regression PASS |
| Three journeys | Confirmation copy aligned; CRM tags preserved in product |
| Security | Same Turnstile/session/allowlist gates; embed does not bypass |

---

## ALTUS

| Item | Status |
|---|---|
| Campaign | `altus` / `retirement-opportunity` / `2f3c71dc-0e03-417c-a9e6-661b446bf29c` |
| External distribution | Remains off / held default |
| RHP life campaign | Preserved at `/c/rhp-insurance/fl-life-consultations` and `/partners/rhp-insurance/*` |
| Email / SMS | Remain synthetic until separately authorized |

---

## GO / NO-GO

| Capability | Status |
|---|---|
| Public website redesign | **GO** (deployed gated) |
| Retirement assessment intake | **NO-GO** (flag unset; legal/consent outstanding) |
| Consultation / callback / resources journeys | Implemented; intake gated |
| CRM persistence | Ready when authorized |
| Founder notifications | Infrastructure present |
| Automated email / SMS | **NO-GO** |
| External lead distribution | **NO-GO** (disabled) |

---

## Activation (when counsel + founder authorize)

```
ALTUS_PUBLIC_LAUNCH_CAMPAIGN_ALLOWLIST=rhp-insurance/fl-life-consultations,altus/retirement-opportunity
HIGHWATER_LEGAL_DOCUMENTS_STATUS=approved   # genuine counsel only
NEXT_PUBLIC_HIGHWATER_RETIREMENT_ASSESSMENT_ENABLED=true
```
Redeploy so the public flag bakes into the build.

### Intake rollback
```
ALTUS_PUBLIC_LAUNCH_CAMPAIGN_ALLOWLIST=rhp-insurance/fl-life-consultations
NEXT_PUBLIC_HIGHWATER_RETIREMENT_ASSESSMENT_ENABLED=false
```
