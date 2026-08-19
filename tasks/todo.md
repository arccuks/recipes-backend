# Refresh tokens: one row per session, not one row per device string

## Context

Production symptom: `POST /api/auth/refresh` with a well-formed refresh token returned `403 Forbidden`.
Prod runs `ACCESS_TOKEN_SECRET_EXPIRES_IN=15m` and `REFRESH_TOKEN_SECRET_EXPIRES_IN=31d`, so expiry is not
the cause.

Root cause: `generateUserTokens` treated `(userId, deviceInfo)` as the session key. `deviceInfo` is
`${osName} ${osVersion} - ${browser}` - e.g. `Windows 10 - Chrome` - with the browser version deliberately
stripped, and Windows 11 still reports `NT 10.0`, so **every Chrome-on-Windows session of a user collapsed
into one row holding one hash**.

```
PC A logs in   -> row R = hash(TA1)
PC B logs in   -> row R = hash(TB1)      TA1 now matches nothing
PC A refreshes -> hash not found         -> 403
```

Two secondary defects found in the same path:

- **Concurrent refresh raced.** Rotation overwrote `refreshTokenHash` unconditionally with no grace window,
  so of two parallel refreshes on one token the loser got a 403 and the client logged the user out.
- **All three 403 branches returned the same string and logged nothing**, so production could not tell
  "unknown token" from "expired" from "user missing". This is why diagnosis needed guesswork.

## Decisions taken with the user

- A refresh-token row **is** a session. Its key is the existing `id`; the hot-path lookup key is the existing
  `refreshTokenHash`. Issuance never looks a row up - it inserts.
- `deviceInfo` is demoted to display-only metadata for `/api/user-devices`. It is never a key.
- Row growth is bounded by pruning expired rows and capping rows per `(userId, deviceInfo)`.
- Genuine per-device identity requires a client-generated `deviceId`; that is phase 2, because it needs the
  frontend and the Android client to send it.
- Phase 1 is code-only - no migration - so it can ship on its own.

## Phase 1 - stop the cross-device collision (code only)

- [x] `configService.ts`: `MAX_REFRESH_TOKENS_PER_DEVICE` (env override, default 5) and
      `REFRESH_TOKEN_ROTATION_GRACE_MS`.
- [x] `userRefreshTokenModel.ts`: drop `getUserRefreshTokenByUserIdAndDeviceInfo` (it encodes the bug); add
      `deleteExpiredUserRefreshTokens`, `deleteSurplusUserRefreshTokensForDevice`,
      `rotateUserRefreshTokenHash` (conditional `updateMany` on the old hash, returns whether it won).
- [x] `tokenService.ts`: `generateUserTokens` always inserts, then prunes and caps.
- [x] `tokenService.ts`: own the whole refresh flow in `refreshUserTokens`, returning a discriminated result
      so the route stays thin and each rejection has a named reason.
- [x] `tokenService.ts`: 30s in-memory rotation grace map keyed by the superseded hash, mirroring the
      `pendingTokens` idiom already in `oauthService.ts`, so a losing concurrent refresh receives the winner's
      tokens instead of a 403.
- [x] `authRoutes.ts`: `/refresh` delegates to `refreshUserTokens` and logs the rejection reason with the ip
      and no token material.
- [x] Verify: `tsc --noEmit`, `eslint`, `npm run build`, and a live two-identical-devices test against the
      local DB.

### Accepted tradeoff on the grace window

For 30s after a rotation, replaying the superseded token returns the current token pair rather than 403.
That is the standard short-grace approach (RFC 9700 permits it) and it is what makes multi-tab clients work.
The window is in-memory and process-local: a restart just costs a rare 403, the same as today's behaviour.
The stricter alternative - reuse detection that revokes the whole session on replay - needs the durable
`previousTokenHash` column from phase 2 to distinguish a replay from a retry, so it is deliberately deferred.

### Optional phase 1b - unique index on the hash

`refreshTokenHash` carries a plain index (`IX_UserRefreshTokens_Hash`). Making it `@unique` would enforce
one row per token and allow `findUnique`. Not required by phase 1's race-safe rotate, so it is split out.
Check for duplicates before migrating:

```sql
SELECT refreshTokenHash, COUNT(*) c FROM UserRefreshTokens GROUP BY refreshTokenHash HAVING c > 1;
```

## Phase 2 - `deviceId` for real per-device sessions  (DONE)

- [x] Schema: `deviceId String? @db.VarChar(64)` plus `IX_UserRefreshTokens_UserDevice` on
      `(userId, deviceId)`.
- [x] Migration `20260819122920_add_refresh_token_device_id`, hand-authored and applied locally.
- [x] `readDeviceId` in `authHelperService.ts`: uuid-validated, lowercased, `null` on anything else.
- [x] `generateUserTokens(user, deviceInfo, deviceId)`: reuse the `(userId, deviceId)` row when one
      exists, otherwise insert.
- [x] `POST /api/auth/login` accepts `deviceId`; `GET /api/oauth/login?deviceId=` carries it through the
      session to the callback.
- [x] Cap scoped to `deviceId IS NULL` rows so legacy clients cannot evict identified sessions.
- [x] `/api/user-devices/:id` returns `deviceId`.
- [x] `ANDROID_CLIENT_GUIDE.md`: new "Device identity" section and updated `LoginRequest`.

### Client contract

The client generates a uuid **once per install** and persists it - `localStorage` in the browser,
`SharedPreferences` on Android. Not per login, and never server-generated: a server-minted id would be
new on every call, which is strictly worse than phase 1.

```js
const getDeviceId = () => {
    let id = localStorage.getItem("deviceId");
    if (!id) {
        id = crypto.randomUUID();
        localStorage.setItem("deviceId", id);
    }
    return id;
};
```

Sent as `deviceId` in the `POST /api/auth/login` body, and as `?deviceId=` on `GET /api/oauth/login`.

### Decisions made while implementing

- **A malformed `deviceId` does not fail the login.** It is ignored with a warning and the session
  behaves like a legacy one. Rejecting the login outright would let a client-side bug lock users out of
  an otherwise valid credential flow; the warning surfaces it without an outage.
- **The cap now only counts `deviceId IS NULL` rows.** Capping the whole `(userId, deviceInfo)` bucket
  would evict a legitimate sixth Chrome-on-Windows *device* - reintroducing the very bug phase 1 fixed.
  Identified rows are self-limiting at one per install, and abandoned installs age out via `expiresAt`
  pruning, so nothing grows without bound.
- **Slot reuse refreshes `deviceInfo`** as well as the hash, so a device whose browser updated shows its
  current description in the device list.
- `deviceId` lookups stay scoped by `userId`, so a spoofed or copied id cannot reach another account.

## Review

### What changed

- `configService.ts`: `MAX_REFRESH_TOKENS_PER_DEVICE` (env `MAX_REFRESH_TOKENS_PER_DEVICE`, default 5) and
  `REFRESH_TOKEN_ROTATION_GRACE_MS` (30s).
- `userRefreshTokenModel.ts`: `getUserRefreshTokenByUserIdAndDeviceInfo` deleted;
  `deleteExpiredUserRefreshTokens`, `deleteSurplusUserRefreshTokensForDevice`,
  `rotateUserRefreshTokenHash` added.
- `tokenService.ts`: `generateUserTokens` always inserts, prunes expired rows, then caps per device.
  `refreshUserTokens` owns the whole refresh flow behind a single-flight map and returns a discriminated
  `RefreshOutcome`.
- `authRoutes.ts`: `/refresh` is now 15 lines that delegate and log the rejection reason; the shared
  `SESSION_ENDED_MESSAGE` constant replaces three copies of the literal.

### Two further defects found only by running the test

- **The cap could evict the session it had just created.** `lastUsed` is `DateTime(0)` - second precision -
  so logins inside the same second tie, and `orderBy: { lastUsed: "desc" }` put the new row in the surplus
  arbitrarily. Fixed with an `id: "desc"` tie-break; the new row always holds the highest id.
  Symptom in the test was a `404` from `/logout` on a token whose row had already been deleted.
- **The grace map alone did not fix the concurrent race.** The loser checked the map before the winner had
  written to it, so parallel refreshes still produced a 403. Fixed by coalescing concurrent refreshes of the
  same token onto one in-flight promise (`rotationsInFlight`); the grace map now only covers replays that
  arrive after the first call has already finished.

### Verification

`tsc --noEmit` clean, `eslint` clean on all four changed files, `npm run build` succeeds.

End-to-end test against the local MariaDB and a live server on port 3011, driving the real HTTP endpoints:
**27 checks, all passing** - two logins under one identical Chrome-on-Windows User-Agent produce two rows
and both refresh successfully; rotation, grace replay, three-way concurrent refresh, the per-device cap
including the newest-session regression, unknown/expired/missing-token rejections with the expired row
deleted, and logout scoped to its own session.

The same test run against the pre-fix code (`git stash push src/`) fails **13 of 27**, reproducing the
production report verbatim:

```
FAIL  two session rows exist          got 1
FAIL  PC A refresh 200                got 403 {"message":"Lietotāja sessija beigusies"}
FAIL  all three parallel refreshes    200,500,500
```

Note the pre-fix concurrent refresh returned **500**, not 403: `prisma.update` threw
`DriverAdapterError: Record has changed since last read in table 'UserRefreshTokens'` and nothing caught it.
So prod logs may hold unexplained 500s on `/refresh` alongside the 403s.

### Notes for the user

- Nothing was run against the production database. The prod-side question that remains is whether any
  `UserRefreshTokens` rows should be cleared on deploy - they need not be: existing rows keep working, they
  simply stop being shared between devices from the next login onward.
- Optional new env var `MAX_REFRESH_TOKENS_PER_DEVICE` (default 5). No env change is required to deploy.
- Docker Desktop and the `recipes-mariadb` container were started for verification and left running.
- The test script was temporary and has been removed; there is no test runner in this project to add it to.

### Phase 2 verification

`tsc --noEmit` clean, `eslint` clean on every changed file, `npm run build` succeeds.

The end-to-end suite grew from 27 to **43 checks, all passing**, adding: two PCs on one User-Agent with
distinct device ids get two rows and both refresh; a re-login on one device reuses its own slot and leaves
the other device untouched; absent and malformed device ids always insert and never share a slot; the cap
trims only `deviceId IS NULL` rows while identified sessions survive; and the same `deviceId` under two
different accounts stays isolated.

### Prod rollout for phase 2

1. **`20260818142920_drop_recipes_image_column` is still pending on prod** from the carousel task - see
   `tasks/todo-recipe-images.md`. It must not run before the carousel dist is live. Applying the deviceId
   migration with `prisma migrate deploy` would run **both**. Apply this one on its own instead:
   `prisma db execute` the new migration file, then `prisma migrate resolve --applied
   20260819122920_add_refresh_token_device_id`.
2. `prisma db execute --file` printed usage rather than running on this Prisma version; verify the column
   exists with `SHOW COLUMNS FROM UserRefreshTokens LIKE 'deviceId'` **before** marking it applied. Locally
   the SQL had to be piped into the mariadb client directly.
3. The column is nullable and additive, so the backend can be deployed before any client sends a
   `deviceId`; existing rows keep working untouched.
