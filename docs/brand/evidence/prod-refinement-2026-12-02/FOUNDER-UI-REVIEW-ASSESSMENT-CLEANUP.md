# Founder UI review — assessment cleanup

**Date:** 2026-12-02  
**Branch:** `feature/highwater-prod-refinement`  
**Deploy:** Held pending screenshot approval

## Changes

1. Removed public **Other ways to continue** section (callback / educational-resources buttons and related copy). Primary next step remains the consultation calendar. Customers can still **Continue without booking**. Backend callback/resources paths preserved.
2. Removed **Preferred contact** from Contact & Consent. State spans the full row. API accepts empty/omitted `preferredContact` without inventing a channel preference or marketing consent.

## Screenshots (local build)

- Contact desktop: `screenshots/assessment-contact-desktop-1440.png`
- Contact mobile: `screenshots/assessment-contact-mobile-390.png`
- Homepage desktop: `screenshots/homepage-hero-desktop-1440.png`
- Homepage mobile: `screenshots/homepage-hero-mobile-390.png`

## Local verification notes

- Contact restore showed: First/Last/Email/Mobile/State + Required acknowledgment; **no** Preferred contact; **no** Other ways to continue.
- Primary CTA remains **Start Your Retirement Planning**.
