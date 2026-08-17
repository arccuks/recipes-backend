# Fix OAuth flow for new NextByte auth provider

## Context

The auth server was replaced (`NextByte-Auth`, running on `http://localhost:3000`). Its
discovery document (`/.well-known/openid-configuration`, also served at
`/oidc/openid-configuration`) publishes different endpoint paths than the ones this
backend hardcodes:

| purpose  | old (hardcoded here) | new (provider)    |
| -------- | -------------------- | ----------------- |
| authorize| `/oauth/authorize`   | `/auth/authorize` |
| token    | `/oauth/token`       | `/token`          |
| userinfo | `/oauth/userinfo`    | `/oidc/userinfo`  |

All three old paths return 404 on the new server (verified with curl).

Second live bug: `NEXTBYTE_AUTH_URL=http://localhost:3000/` has a trailing slash, so the
built URL was `http://localhost:3000//oauth/authorize` (double slash).

Third: the new provider's `userinfo` claims are `sub`, `id`, `roles`, `username`,
`preferred_username`, `name`, `email` — and its `name` claim mirrors the username. The old
mapping used `email` as the username and copied `name` into the first-name column.

## Plan

- [x] Add endpoint path constants + scope + discovery cache TTL to `src/enums/OAuthConsts.ts`
- [x] Normalize `authServerUrl` (strip trailing slashes) in `src/services/configService.ts`
- [x] Resolve endpoints from the provider's discovery document in `src/services/oauthService.ts`,
      cached, falling back to the documented paths if discovery is unreachable.
      Paths come from discovery; the host always comes from `NEXTBYTE_AUTH_URL`.
- [x] Map the new userinfo claims (`preferred_username` for username, `sub` for the OAuth id,
      ignore `name` when it just repeats the username)
- [x] Make `/api/oauth/login` async for the awaited endpoint lookup
- [x] Verify: discovery resolution, `/api/oauth/login` redirect target, token/userinfo reachability

## Review

### Changes

- `src/enums/OAuthConsts.ts` — added `OAUTH_DISCOVERY_PATH`, `OAUTH_FALLBACK_ENDPOINT_PATHS`,
  `OAUTH_SCOPE`, `OAUTH_DISCOVERY_CACHE_TTL_MS`. No more URL paths spelled out inline.
- `src/services/configService.ts` — `authServerUrl` now strips trailing slashes.
- `src/services/oauthService.ts` — `getOAuthEndpoints()` reads the discovery document once per
  hour and caches it, falling back to `OAUTH_FALLBACK_ENDPOINT_PATHS` when it is unreachable;
  `buildAuthUrl`/`exchangeCodeForTokens` use it. Only the *path* comes from discovery — the host
  is always `NEXTBYTE_AUTH_URL`, since the document is generated from the auth server's own issuer
  setting (which may be a public URL we do not reach it on) and the token request carries the
  client secret. `mapUserInfo()` maps the provider's claim names.
- `src/services/oauthService.ts` — `processOAuthUser` now matches returning users on the OAuth
  subject id first (via the already-present but unused `getUserByOAuthId`), then email, then
  username. Needed because the username claim is no longer the email: matching by username first
  would have let an upstream username collide with a local password account, and legacy rows
  (which stored the email as the username) still resolve through the email step.
- `src/routes/oauthRoutes.ts` — `/login` is async and awaits `buildAuthUrl`.

### Verification (against the live auth server on :3000 and dev backend on :3010)

- `/api/oauth/login` → `http://localhost:3000/auth/authorize?...`: single slash, correct PKCE
  params. Was `http://localhost:3000//oauth/authorize` (404) before.
- Following that authorize URL → `302 /auth/login?client_name=recipe-app`, i.e. the client,
  redirect URI and scopes are all accepted.
- `/api/oauth/callback` with a deliberately invalid code → redirects to the frontend with
  `error=Invalid or expired authorization code`, a provider-level OAuth error. This proves the
  token endpoint is reached at `/token` (a wrong path would surface as a 404 message).
- Endpoint resolution checked three ways: base URL with trailing slash, without, and pointed at a
  dead port (fallback) — all three produce the correct single-slash URLs.
- `npx tsc --noEmit` clean, `npm run build` succeeds, eslint clean on all changed files
  (the 1325 repo-wide lint errors are pre-existing — identical count on stashed main).

### Not verified

- A real browser login: the only auth-server account allowed on `recipe-app-n` is `arccuks`, whose
  password I do not have. The claim mapping is derived from the provider's own
  `buildUserInfoResponse` (`sub`, `id`, `roles`, `username`, `preferred_username`, `name`, `email`,
  scope-gated), but the userinfo leg has not run against a live token.

### Not done (flagged to the user)

- The provider now returns `roles` in both the userinfo and token responses; this backend still
  ignores them and assigns its own default role on first login.
- The provider's `name` claim currently just repeats the username, so new OAuth users get an empty
  `name`/`surname` until the auth server stores real ones.
