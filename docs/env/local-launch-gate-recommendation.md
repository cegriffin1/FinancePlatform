# Local launch gate recommendation (for review)

**Do not apply silently.** Review before changing `.env.local`.

## Finding

Local `.env.local` currently has:

- `HIGHWATER_PUBLIC_LAUNCH=open`
- `NEXT_PUBLIC_SUPABASE_URL` → staging project `xrxikvktrngmbiavhwlp`
- `ALTUS_DATA_MODE=supabase`
- `NEXT_PUBLIC_APP_URL=http://localhost:3000`

## Risk

With the gate **open**, anonymous public assessment / appointment APIs on localhost can write **staging** consumer data. This does **not** prove production is open (production snapshot omits the var → code fail-closes), but it is unsafe for staging hygiene.

## Recommended local defaults (staging-backed localhost)

```bash
HIGHWATER_PUBLIC_LAUNCH=closed
PROVIDER_MODE=SIMULATION
ALLOW_LIVE_AD_PUBLISH=false
# LIVE_SOCIAL_OAUTH_ENABLED remains hard-coded false in source until approved
```

Use authenticated ALTUS Highwater launch-tester membership for consumer path testing while closed.

## Production

Do not change hosted production `HIGHWATER_PUBLIC_LAUNCH` in this mission.  
Committed production env snapshot leaves it unset → fail closed.
