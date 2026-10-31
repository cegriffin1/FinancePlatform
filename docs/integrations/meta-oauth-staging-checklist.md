# Meta OAuth staging developer checklist

**Status:** Readiness checklist only — do not create the Meta app or request tokens until staging hostname exists.  
**Code gate:** `LIVE_SOCIAL_OAUTH_ENABLED=false`  
**Graph API:** `v26.0`

## Exact staging callback (once hostname exists)

```text
https://staging.altus.highwaterctl.com/api/marketing/oauth/callback
```

Until then, localhost-only testing would use:

```text
http://localhost:3000/api/marketing/oauth/callback
```

Localhost is acceptable for Meta **development** redirect allowlisting, but is **not** a substitute for a dedicated staging hostname.

## Developer app setup

1. Create a **staging** Meta app (separate from any production app).
2. Add **Facebook Login for Business**.
3. Valid OAuth Redirect URIs: exact staging callback (HTTPS).
4. Add testers / developers / admins who own the FB Page + IG professional account.
5. Ensure a Facebook Page exists and the tester can perform Page tasks.
6. Link an Instagram **professional** account to that Page.
7. Request only connect scopes below (Development mode first).

## Required permissions (initial connect)

| Permission | Required? | Why |
| --- | --- | --- |
| `pages_show_list` | **Yes** | `GET /me/accounts` Page discovery |
| `instagram_basic` | **Yes** | Read linked IG professional account via Page |

**Sufficient for implemented discovery** (`/me`, `/me/accounts` with `instagram_business_account`). Official Meta get-started lists exactly these two.

### Conditional caveat (do not add yet)

If a user's Page role was granted **only** via Business Manager, Meta docs may also require `ads_management` or `ads_read` to read `instagram_business_account`. Document failure (`META_IG_NOT_FOUND` / permission denied) and revisit only if staging testers hit that case.

### Deferred (`META_FUTURE_SCOPES` in code)

- Publishing: `pages_manage_posts`, `instagram_content_publish`, `pages_read_engagement`
- Advertising: `ads_read`, `ads_management`
- Leads: `leads_retrieval`
- Insights: `instagram_manage_insights`, `pages_read_user_content`
- Business Manager: `business_management`

## Server secrets (staging only)

| Name | Purpose |
| --- | --- |
| `META_APP_ID` | App id |
| `META_APP_SECRET` | App secret (server only — never `NEXT_PUBLIC_`) |
| `META_REDIRECT_URI` | Exact callback URL |
| `PROVIDER_CREDENTIAL_ENCRYPTION_KEY` | AES-GCM seal for LIVE token bundles |
| `OAUTH_STATE_SIGNING_SECRET` | HMAC for OAuth state nonces |

Also ensure durable staging persistence (`ALTUS_DATA_MODE=supabase` + staging service role).

## Security behaviors already implemented

- Durable single-use OAuth nonces (org + user bound)
- LIVE persistence refuses in-memory fallback
- LIVE credentials must be `aesgcm:` sealed
- Callback redirect from `NEXT_PUBLIC_APP_URL` only (not Host header)
- `META_REDIRECT_URI` origin must match `NEXT_PUBLIC_APP_URL`
- Client allowlists Meta dialog hosts only
- Simulation disconnect does **not** call Meta revoke APIs
- Public DTOs never include `credential_ref` / access tokens

## Development-mode limitations

- Only roles/testers listed on the Meta app can authorize
- App Review required before public customers can grant permissions
- Long-lived user tokens still expire — health/reconnect UX required
- No publishing/ads until scopes + `ALLOW_LIVE_AD_PUBLISH` separately approved

## Disconnect / reconnect

- Disconnect clears durable credentials (and best-effort Meta revoke for LIVE mode only)
- Reconnect starts a fresh authorize → exchange → discovery cycle
