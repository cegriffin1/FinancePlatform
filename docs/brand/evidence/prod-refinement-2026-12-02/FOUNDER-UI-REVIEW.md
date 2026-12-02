# Founder UI review — Highwater production refinement

**Branch:** `feature/highwater-prod-refinement`  
**Date:** 2026-12-02  
**Deploy status:** UI changes **not deployed** pending founder screenshot review.

## Screenshots (local production build)

- Desktop 1440×900: `screenshots/homepage-hero-desktop-1440.png`
- Mobile 390×844: `screenshots/homepage-hero-mobile-390.png`

## Hero CTA verification (local build)

- Primary CTA reads **Start Your Retirement Planning**
- Do not use Training / Free Retirement Assessment / Planning Now variants
- Secondary **Explore Retirement Resources** removed from hero
- CTA remains `#retirement-quiz` (embedded assessment)
- Disclaimer preserved in hero
- Final-section resources link elsewhere remains (educational, not hero)

## Also in this branch (code-complete; production deploy pending review)

- Q25 monthly calendar + AM/PM ET times
- Internal ALTUS calendar AM/PM + default 9:00 AM–5:00 PM ET day/week grid
- Consent v3 single required checkbox
- CRM Lead Score Breakdown (explainable from `retirement-opportunity-score-v1`)
- Agent email: inbox confirmed; identical-event dedupe only (new_lead not superseded)

## Ask

Approve UI deploy to production after reviewing the screenshots above.
