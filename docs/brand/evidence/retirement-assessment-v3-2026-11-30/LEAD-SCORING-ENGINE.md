# Highwater retirement lead scoring — production formula

**Authoritative source:** `RetirementOpportunityScoringService`  
**Score version:** `retirement-opportunity-score-v1`  
**Temperature version:** `lead-temperature-v1` (separate operational temperature)

Lead scores are **internal marketing prioritization indicators**, not financial suitability determinations or personalized recommendations.

Weights and thresholds below are the **existing production formula**. Do not change without founder approval.

## Overall formula (0–100)

| Dimension | Max points |
| --- | ---: |
| Opportunity size (repositionable assets) | 30 |
| Intent / decision timing | 25 |
| Retirement need | 20 |
| Strategy alignment | 15 |
| Engagement / profile quality | 10 |
| **Total** | **100** |

Score is clamped to 0–100 after summing dimension totals.

## Opportunity size (max 30)

From `AssetQualificationService.opportunityPoints` / `DEFAULT_ASSET_BANDS`:

| Repositionable asset band | Points |
| --- | ---: |
| None currently available | 0 |
| Under $250,000 (or legacy Under $250K) | 3 |
| $250,000–$499,999 (or legacy $250K–$499K) | 15 |
| $500,000–$749,999 | 20 |
| $750,000–$999,999 | 25 |
| $1 million–under $2 million (or legacy $1M–$1.99M) | 28 |
| $1 million–under $3 million / $1M+ / $2M+ / $3M+ bands | 30 |

Missing/unanswered repositionable assets → **0 points**.

Target commercial threshold remains **$250K+** repositionable (`TARGET_REPOSITIONABLE_MIN_CENTS`). Below-target assets cannot classify as Elite/High Priority even with a high numeric score.

## Intent / timing (max 25)

Base from `DEFAULT_INTENT_TIMELINE_POINTS` (decision timeline):

| Decision timeline | Points |
| --- | ---: |
| Immediately | 25 |
| Within 30 days | 22 |
| 1–3 months | 17 |
| 3–6 months | 11 |
| 6–12 months | 6 |
| Just researching | 2 |
| Missing / unanswered | 0 |

Bonuses (still capped at 25):

- Appointment requested: **+3**
- Current advisor answer includes `considering`: **+2**

## Retirement need (max 20)

| Factor | Points |
| --- | ---: |
| Retirement timing Already retired / Within 2 years | +6 |
| Retirement timing 2–5 years | +4 |
| Market drop Extremely / Very concerned | +4 |
| Principal protection ≥ 8 | +3 |
| Lifetime income importance ≥ 8 | +3 |
| Existing guaranteed income = Neither | +2 |
| Inflation concern ≥ 7 | +2 |

Missing answers simply skip those bonuses. Dimension capped at 20.

## Strategy alignment (max 15)

| Factor | Points |
| --- | ---: |
| Primary objective present | +4 |
| Employer assets = Former employer | +4 |
| Asset location captured | +3 |
| Liquidity timeline present | +2 |
| Existing annuity status present | +2 |

## Engagement / profile quality (max 10)

| Factor | Points |
| --- | ---: |
| Assessment substantially complete (≥80% profile or completed flag) | +3 |
| Contact submitted | +3 |
| Consent recorded | +2 |
| No duplicate/fraud flag | +2 |

## Opportunity classification (score + asset gate)

| Classification | Rule |
| --- | --- |
| ELITE_OPPORTUNITY | score ≥ 90 **and** meets $250K+ target |
| HIGH_PRIORITY | score ≥ 80 **and** meets target |
| QUALIFIED | score ≥ 70 **and** meets target |
| DEVELOPING | score ≥ 55 (or high score without target assets) |
| NURTURE | score &lt; 55 |

## Operational temperature (separate service)

`LeadTemperatureService` / `DEFAULT_TEMPERATURE_THRESHOLDS`:

| Temperature | Min temperature score |
| --- | ---: |
| READY_NOW | 90 |
| VERY_HOT | 75 |
| HOT | 65 |
| WARM | 50 |
| COLD | 0 |

CRM “hot / warm / cold” language maps from this operational temperature (and opportunity classification), not from inventing a second formula.

## Conditional / missing answers

- Unanswered keys contribute **0** for that factor.
- Conditional questions that never appear leave their fields absent → no points.
- Historical band labels remain scored via legacy keys in `DEFAULT_ASSET_BANDS`.

## CRM UI

Lead detail → expandable **Lead Score Breakdown** uses stored `qualification.opportunity` factors when present, otherwise recomputes with `RetirementOpportunityScoringService` from assessment answers.
