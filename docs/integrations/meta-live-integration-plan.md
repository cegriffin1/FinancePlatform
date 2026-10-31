# Meta LIVE Connected Accounts — persistence design & implementation plan

**Status:** Design only. Not activated.  
**Foundation on origin:** `42f133551c60b1b408489fcbf26ae55985799fa9`  
**Hard gate:** `LIVE_SOCIAL_OAUTH_ENABLED=false` until phases A–C are complete and separately approved.

Highwater Capital = consumer brand. ALTUS = marketing/CRM platform that owns org-scoped connections.

---

## Phase 1 result (push)

| Check | Result |
| --- | --- |
| Local SHA | `42f133551c60b1b408489fcbf26ae55985799fa9` |
| Remote `origin/feature/altus-launch-sprint` | Same SHA (fast-forward push) |
| Draft migration committed | Yes — **not applied** |
| Secrets in commit | None detected |
| Unrelated dirty files | Preserved locally (not pushed) |
| Deploy / LIVE OAuth / ads | Not performed |

---

## Phase 2 — Durable persistence design

### Existing assets to reuse

| Asset | Role |
| --- | --- |
| `public.integration_connections` | Org + provider unique row; already has `credential_ref`, scopes, sync/expiry timestamps, mode, display name |
| `credentialVault.sealTokenBundle` / `openTokenBundle` | AES-GCM seal of `{ access_token, refresh_token, expires_at, scopes }` |
| `integrations.view` / `integrations.manage` | Server RBAC via `requireOrgAuth` |
| RLS `integrations_all` | Membership-scoped access for client paths; **service role** used for token writes |
| Draft `oauth_state_nonces` | Multi-instance single-use CSRF ledger |

### Target data model (prefer extend, don’t invent parallel tables)

#### A. `integration_connections` (provider connection — durable)

Keep one row per `(organization_id, provider)` with `provider = 'meta'` for Facebook + Instagram.

| Field | Source | Purpose |
| --- | --- | --- |
| `organization_id` | auth ctx | Tenant ownership |
| `provider` | `meta` | Shared FB/IG OAuth |
| `status` | CONNECTED / EXPIRED / ERROR / … | Health |
| `mode` | SIMULATION \| LIVE | Never mix tokens |
| `credential_ref` | vault seal | **Opaque**; never SELECT to browser |
| `provider_account_id` | Meta user or business id | Primary external id |
| `provider_business_id` | Meta Business Manager id | Optional |
| `scopes` | granted scopes | Audit least-privilege |
| `permissions_summary` | human labels | UI only |
| `display_account_name` | Meta user/business name | UI |
| `authorized_assets` | non-secret labels **or** prefer child table | UI summary |
| `platform_hint` | `facebook` \| `instagram` | Which card started connect |
| `connected_by` / `connected_at` | profile + time | Ownership |
| `last_refreshed_at` / `token_expires_at` / `last_synced_at` | health | Refresh / reconnect UX |
| `last_error` | safe message | Reconnect guidance |
| `config` jsonb (existing) | asset selection ids | Selected page/ig/ad account ids (non-secret) |

**Do not store raw tokens in `config` or `authorized_assets`.**

#### B. Authorized business assets (recommended child rows)

For discoverable assets after OAuth, prefer normalized rows over a text array alone:

Option (additive, future migration — not the current draft):

```text
integration_connection_assets
  id, connection_id, organization_id
  asset_type: page | instagram | ad_account | business
  external_id, display_name, metadata jsonb
  selected boolean  -- user-authorized for ALTUS use
  status, last_seen_at
```

Until that lands, draft migration’s `authorized_assets text[]` holds **labels only** for UI; selected ids go in `config` jsonb:

```json
{
  "selected_page_id": "...",
  "selected_instagram_business_account_id": "...",
  "selected_ad_account_ids": []
}
```

#### C. `oauth_state_nonces` (durable CSRF / single-use)

Flow for concurrent Vercel instances:

1. **Authorize start** (service role): insert `{ nonce, organization_id, profile_id, provider, platform, expires_at }` + return HMAC-signed state embedding the same fields.
2. **Callback** (service role):  
   `UPDATE oauth_state_nonces SET consumed_at = now() WHERE nonce = $1 AND consumed_at IS NULL AND expires_at > now() RETURNING *`  
   Zero rows → fail closed (`STATE_REPLAY` / `STATE_EXPIRED` / `STATE_UNKNOWN`).
3. Verify HMAC + org/user binding against returned row.
4. Periodic cleanup job: delete where `expires_at < now() - interval '1 day'`.

RLS: enabled, **no policies** → anon/authenticated denied; only service role backend.

#### D. Ownership & RBAC

| Operation | Permission | Org scope |
| --- | --- | --- |
| List connections / assets | `integrations.view` | `auth.organizationId` only |
| Connect / reconnect / disconnect / select assets | `integrations.manage` | same |
| Token open / refresh | server-only service role | match connection.organization_id |

Membership must be active; bare login insufficient (same pattern as launch tester).

#### E. What survives restarts / multi-instance

| Data | Today | After A–B |
| --- | --- | --- |
| Connections | memory | `integration_connections` |
| Sealed tokens | memory | `credential_ref` column |
| OAuth single-use | memory Map | `oauth_state_nonces` atomic UPDATE |
| Asset labels / selection | memory | columns + `config` / asset table |

---

## Phase 3 — Meta (Facebook + Instagram) integration design

### 1. Meta developer application setup

1. Create Meta App (type: Business) under Highwater/ALTUS BM.
2. Add products: **Facebook Login for Business**, **Instagram Graph API**, (later) **Marketing API**.
3. Valid OAuth redirect: `META_REDIRECT_URI` → `https://<app>/api/marketing/oauth/callback`.
4. Store `META_APP_ID`, `META_APP_SECRET`, `META_REDIRECT_URI`, `PROVIDER_CREDENTIAL_ENCRYPTION_KEY`, `OAUTH_STATE_SIGNING_SECRET` in server env / secret manager only.
5. Use a **test app** + test users/pages for first LIVE connect; production App Review before customer orgs.

### 2. OAuth authorize + callback

- Start: authenticated `integrations.manage` → create durable nonce → redirect to Meta dialog.
- `state` = HMAC(payload including nonce, org, profile, provider=`meta`, platform=`facebook`|`instagram`).
- Callback: validate state → atomic nonce consume → bind session user to `profile_id` → exchange code **server-side only**.
- Never put `code` or tokens on redirect query beyond opaque error codes.

### 3. Code → token exchange

`GET https://graph.facebook.com/v26.0/oauth/access_token` with `client_id`, `client_secret`, `redirect_uri`, `code`.

Then exchange short-lived user token for **long-lived** user token (`fb_exchange_token`).

Seal bundle:

```ts
sealTokenBundle({
  access_token,           // long-lived user token
  refresh_token: null,    // Meta user tokens typically re-auth, not refresh_token
  expires_at,             // from expires_in
  scopes: granted.split(','),
})
```

Persist `credential_ref` on `integration_connections` where `provider='meta'`.

### 4. Validation & renewal

- On sync / before Graph calls: `GET /me?fields=id,name` and `GET /debug_token` (app token) to verify validity/scopes.
- If expired or invalid → set status `EXPIRED` / `ACTION_REQUIRED`, clear ability to publish, prompt **Reconnect**.
- Meta long-lived user tokens (~60d): schedule refresh attempt via re-exchange where supported; otherwise force reconnect before expiry.

### 5. Facebook Page discovery

After connect (with pages scopes):

`GET /me/accounts?fields=id,name,access_token,tasks`

- Store Page id/name in assets; **Page access tokens** must be sealed separately or derived at use time from user token — prefer derive-at-use and never return to browser.
- User selects which Page(s) ALTUS may use → `config.selected_page_id`.

### 6. Instagram professional account discovery

For each selected Page:

`GET /{page-id}?fields=instagram_business_account{id,username,name}`

- Require IG professional account linked to the Page.
- Save id/username as asset; selection in `config.selected_instagram_business_account_id`.

### 7. Ad account discovery (only if Marketing API approved)

`GET /me/adaccounts?fields=id,name,account_status,currency`

- Gate behind App Review + explicit product enablement.
- Do **not** request ads scopes in the first organic-connect phase.
- Never enable spend without `ALLOW_LIVE_AD_PUBLISH` + separate approval.

### 8. Disconnect & revocation

1. Delete/null `credential_ref` and mark `disconnected` (org-scoped row).
2. Best-effort `DELETE /{user-id}/permissions` to revoke app authorization.
3. Audit `provider.disconnected`.
4. Remove in-memory mirrors if any.

### 9. Permissions & App Review (least privilege by phase)

**Phase C–E (connect + Pages + IG — recommended first LIVE scopes):**

| Scope | Why |
| --- | --- |
| `pages_show_list` | List Pages |
| `pages_read_engagement` | Basic Page metadata |
| `business_management` | BM context when required |
| `instagram_basic` | IG professional identity |

**Defer until publishing phase (H):**

- `pages_manage_posts`, `instagram_content_publish`

**Defer until paid ads phase (I):**

- `ads_management`, `ads_read`, `leads_retrieval`

Do not request deferred scopes in the first LIVE connect dialog.

### 10. Errors & reconnection

| Condition | Status | UX |
| --- | --- | --- |
| User denies dialog | unchanged | Toast: authorization cancelled |
| State invalid/replay | no token write | Fail closed |
| Token exchange fail | ERROR | Safe message + retry |
| Missing Page/IG | ACTION_REQUIRED | Asset picker empty state |
| Token expired | EXPIRED | Reconnect CTA |
| Insufficient scope after Review change | ACTION_REQUIRED | Reconnect with updated scopes |

---

## Phase 4 — Implementation sequence

### A. Durable OAuth state
1. Review/apply `oauth_state_nonces` migration (separate approval).
2. Replace in-memory nonce Map with INSERT + atomic `UPDATE … RETURNING`.
3. Keep HMAC + org/user binding.
4. Tests: multi-instance simulation (two consumes), expiry, replay.

### B. Durable connection persistence
1. Apply `authorized_assets` / `platform_hint` columns (same draft migration).
2. Repository over `integration_connections` (service role writes; public DTO strips `credential_ref`).
3. Wire Connected Accounts API to DB instead of `integrationStore` for meta/linkedin/tiktok rows.
4. Tenant isolation tests against DB.

### C. Meta token exchange & credential storage
1. Implement server exchange + long-lived token + vault seal.
2. Flip connect path for `provider=meta` only behind explicit env + `LIVE_SOCIAL_OAUTH_ENABLED` after A–B.
3. Callback fail-closed until exchange succeeds; no partial token rows.
4. Disconnect + optional permission revoke.

### D. Business asset discovery
1. Pages + IG discovery Graph calls.
2. Persist assets / `config` selections.
3. UI picker on Connected Accounts (FB/IG cards share meta connection).

### E. Authorized account connection testing
1. Meta test app + test Page + test IG.
2. Staging-only env secrets.
3. Manual checklist: connect, list assets, reconnect, disconnect, restart survival.
4. No production org secrets; no publish.

### F. LinkedIn integration
Same A–C pattern with LinkedIn OAuth products; separate scopes/App Review.

### G. TikTok integration
Separate Content Posting vs Marketing apps; simulation already stubbed.

### H. Organic publishing — **separate approval**
Content calendar → provider publish APIs; requires publish scopes + Review.

### I. Paid advertising — **separate approval**
Marketing API, budgets, `ALLOW_LIVE_AD_PUBLISH`, lead webhooks.

---

## Activation gates (do not skip)

| Gate | Required before |
| --- | --- |
| Migration apply approval | A, B |
| Staging Meta app secrets | C, D, E |
| `LIVE_SOCIAL_OAUTH_ENABLED=true` | After A–C tested on staging |
| Production Meta App Review | Customer-facing connect |
| Publish approval | H |
| `ALLOW_LIVE_AD_PUBLISH` + ads approval | I |

## Non-goals (current)

- No production migration apply
- No live OAuth from production
- No social posting
- No advertising spend
- No Highwater public launch-gate changes
