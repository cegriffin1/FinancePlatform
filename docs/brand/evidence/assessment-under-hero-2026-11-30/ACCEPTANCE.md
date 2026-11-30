# Assessment under hero — acceptance

**Deploy:** `dpl_Aqr7swWn8fAN92bp9HehQ2eobCXe`  
**Commit:** `eb1437b`  
**URL:** https://www.highwaterctl.com  

## Placement (verified live)

Homepage order:

1. Nav (3be6e7d labels)  
2. Hero  
3. `#retirement-quiz` — **first content section**  
4. Priorities  
5. Journey → calculator → resources → FAQ → final CTA → footer  

No priority cards between hero and assessment.

## Authorized interactive behavior

When `NEXT_PUBLIC_HIGHWATER_RETIREMENT_ASSESSMENT_ENABLED=true`:

- Embeds `retirement-opportunity-v2` with `autoStart`
- Question 1 opens without a Start click
- Same component/services as `/assessment/retirement`

## Current production (gated)

Educational placeholder in the quiz container — **does not collect/transmit answers or create leads**. Intake not activated.

## Founder interactive preview

```bash
ALTUS_DATA_MODE=simulation \
ALTUS_FOUNDER_ASSESSMENT_PREVIEW=true \
NEXT_PUBLIC_HIGHWATER_RETIREMENT_ASSESSMENT_ENABLED=true \
npm run dev
```

Open `/` — assessment is under the hero; Q1 auto-starts.

## Remaining activation

Counsel / consent / allowlist / enable flag / redeploy + explicit founder authorization.

## Rollback

`dpl_CC6DKKk1nxAeEkHam8oyVSFGEqCj`
