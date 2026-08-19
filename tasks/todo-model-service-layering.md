# Model/service layering audit — src/models

## Scope

Read all 14 files in `src/models`, plus every caller of the functions they expose, looking for logic
that is not data access. Trigger: password hashing sitting inside `userModel.createUser`.

## Rule applied

A model may: build a query, call Prisma, map a row to a domain type (Decimal/BigInt -> number),
and own a transaction boundary. A model may not: decide policy, run crypto, or shape a response.

---

## Findings

### 1. Password hashing lives in the model — and in two other layers as well  (HIGH)

`userModel.ts` runs bcrypt directly:

- `createUser` (line 50) — `bcrypt.hash(user.password!, 10)`
- `resetUserPassword` (line 236) — `bcrypt.hash(password, 10)`

The deeper problem is that hashing responsibility is split three ways and is inconsistent:

| function | takes | hashes where |
| --- | --- | --- |
| `userModel.createUser` | plaintext | inside the model |
| `userModel.resetUserPassword` | plaintext | inside the model |
| `userModel.updateUserPassword` | **a hash** | in the caller |

So the cost factor `10` is hard-coded in five places — `userModel.ts:50`, `userModel.ts:236`,
`userRoutes.ts:107`, `userProfileRoutes.ts:165`, `authHelperService.ts:42` — and `bcrypt.compare`
appears in two route files (`authRoutes.ts:52`, `userProfileRoutes.ts:116`). Raising the cost factor
or moving to argon2 currently means editing routes and models.

Two defects hiding inside the misplaced code:

- `resetUserPassword` wraps everything in `try { ... } catch { log(error) }` and returns `void`.
  `authRoutes.ts:84` therefore answers `201 Success resetting user` even when the update failed —
  an unknown username raises Prisma `P2025`, which is logged and discarded.
- `createOAuthUser` stores `password: ""` (`userModel.ts:74`). Not exploitable — `bcrypt.compare(x, "")`
  returns `false` for every input, verified by running it — but the column is `String?` and the
  honest value is `null`.

### 2. Lockout counter policy lives in the model, duplicated in a service  (MEDIUM)

`userModel.resetUserLoginAttempt` (210) and `incUserLoginAttempt` (215) implement the lockout rule and
mutate the caller's object before persisting. The other half of the same rule already lives in
`authHelperService` (`isBlocked`, `checkBlockedUser`, `unblockUser`). `unblockUser` and
`resetUserLoginAttempt` are two implementations of one rule — zero `loginAttempts` — reaching the DB by
different paths (`updateUser` vs `updateUserLoginAttempt`).

Side finding: `authRoutes.ts:62` and `:69` call these without `await`. Floating promises on a write.

### 3. `loginAttemptModel.checkBlocked` decides policy — and is dead  (MEDIUM / cleanup)

Lines 69-86 mix a count query with the threshold comparison `count >= maxAttempts` and the window
arithmetic. Nothing calls it. Its service-layer twin `authHelperService.checkBlockedByIp` is also
dead, and that one queries `prisma.loginAttempts` directly (`authHelperService.ts:5,21`) — the inverse
violation, a service bypassing the model layer. `hashToken` and `verifyTokenHash` in the same file are
dead too.

### 4. `omitPassword` shapes the response inside the model  (LOW-MEDIUM)

`userModel.omitPassword` (83) deletes `password` and derives `isOAuth`. Because the model decided to
strip a field, every read exists twice: `getUserById` / `getUserByIdWithPassword`,
`getUserByUsername` / `getUserByUsernameWithPassword`. The split itself fails safe and is worth
keeping; the derived `isOAuth` flag is presentation and belongs with the profile serializer.

---

## Looked at and deliberately left in the model

- Decimal/BigInt -> number mappers: `recipeIngredientModel` (`amount.toNumber()`),
  `shopProductPriceModel.decimalToNumber`, `loginAttemptModel.serializeLoginAttempt`. Row-to-domain
  mapping is a model's job.
- `recipeModel.getRecipes` where-clause construction — query building, not policy.
- `shopProductPriceModel.replaceForIngredient` — the transaction boundary belongs to the persistence
  layer; the TTL that decides *when* to replace already sits in `priceComparisonService`.
- Row flatteners in `ingredientModel`, `tagModel`, `rolePermissions`, `userRoleModel`.
- `recipeImageService.syncRecipeImages` — already correctly placed; `recipeImageModel` is pure.

Unrelated defect noticed while reading, not part of this refactor: `recipeModel.getRecipes` catches any
Prisma error and returns `[]` (line 121), so a DB failure is indistinguishable from "no recipes".

---

## Plan

### Phase 1 — one home for password crypto

- [ ] `configService.ts`: add `PASSWORD_HASH_ROUNDS = 10`.
- [ ] New `services/passwordService.ts`: `hashPassword(plaintext)`, `passwordMatches(plaintext, hash)`.
      The only file in `src/` that imports bcrypt for passwords.
- [ ] `userModel.ts`: collapse `createUserBase` / `createUser` / `createOAuthUser` into one
      `createUser({ username, passwordHash, ... })` that stores what it is given; OAuth gets `null`.
      Replace `updateUserPassword` + `resetUserPassword` with `setUserPasswordHash(userId, hash)`.
      Drop the bcrypt import.
- [ ] New `services/userAccountService.ts`: `registerUser`, `registerOAuthUser`, `resetPasswordByUsername`
      (looks the user up, throws when absent — this is what fixes the false `201`).
- [ ] Update callers: `userRoutes.ts` (41, 107), `userProfileRoutes.ts` (116, 165), `authRoutes.ts` (52, 84),
      `oauthService.ts` (209). No route imports bcrypt afterwards.

### Phase 2 — one home for the lockout rule

- [ ] New `services/loginPolicyService.ts`: `isBlocked`, `registerFailedLogin`, `clearFailedLogins`,
      `unblockUser`, reading `LOGIN_REATTEMPT_COUNT` via `configService`.
- [ ] `userModel.ts`: keep only `setUserLoginAttempts(userId, count)`; delete `incUserLoginAttempt`,
      `resetUserLoginAttempt`, `updateUserLoginAttempt` and the input-mutating behaviour.
- [ ] `authHelperService.ts`: move the lockout functions out; keep device/user-agent parsing and
      `hashRefreshToken`.
- [ ] `authRoutes.ts`: `await` the counter writes at 62 and 69.

### Phase 3 — delete the dead policy code and the service's Prisma access

- [ ] Delete `loginAttemptModel.checkBlocked`.
- [ ] Delete `authHelperService.checkBlockedByIp`, `hashToken`, `verifyTokenHash`, and the now-unused
      `prisma` and `bcrypt` imports.

### Phase 4 — optional, larger blast radius

- [ ] Move `isOAuth` derivation out of `userModel.omitPassword` into the profile serializer.
- [ ] Move the `UserProfileService` class out of `userProfileRoutes.ts` into `userAccountService.ts`.

## Verification

- [ ] `npx tsc --noEmit` and `npm run build` clean.
- [ ] `grep -rn "bcrypt" src/` — expect `passwordService.ts` only.
- [ ] Live run against the local DB (Docker Desktop must be started first): create user -> login ->
      change own password -> login with the new password -> admin reset -> login -> 5 bad logins block ->
      unblock -> login. Per `lessons.md`, run the same script against stashed pre-change code and diff.
- [ ] Specifically assert `POST /api/auth/reset` with an unknown username no longer answers `201`.

## Review

Phases 1-3 done. Phase 4 not started. Net `-174 / +75` lines across 8 files, plus 3 new services.

### What moved

- New `services/passwordService.ts` — `hashPassword`, `passwordMatches`. The only file in `src/` that
  imports bcrypt. `passwordMatches` returns `false` for an absent plaintext or a `null` hash instead of
  the old `bcrypt.compare(password, user.password || "")` trick.
- New `services/userAccountService.ts` — `registerUser`, `registerOAuthUser`, `setPassword`,
  `resetPasswordByUsername`.
- New `services/loginPolicyService.ts` — `isBlocked`, `registerFailedLogin`, `clearLoginAttempts`.
- `configService.ts` — `PASSWORD_HASH_ROUNDS`, `MAX_LOGIN_ATTEMPTS`.
- `userModel.ts` — `createUserBase` + `createUser` + `createOAuthUser` collapsed into one
  `createUser(UserCreate)` that stores the `passwordHash` it is handed; OAuth accounts store `null`
  rather than `""`. `updateUserPassword` + `resetUserPassword` -> `setUserPasswordHash`.
  `incUserLoginAttempt` + `resetUserLoginAttempt` + `updateUserLoginAttempt` -> `setUserLoginAttempts`.
- Deleted: `loginAttemptModel.checkBlocked`, `authHelperService.checkBlockedByIp` / `hashToken` /
  `verifyTokenHash` / `unblockUser` / `checkBlockedUser`.

### Verified

Both servers run against the LOCAL docker DB, confirmed by the `Database: LOCAL (.env.local)` banner.
Baseline was HEAD `7d01691` in a throwaway `git worktree` on port 3012 (working tree never stashed,
since it was being edited concurrently); new code on 3011. Same script, `verify-password-refactor.ts`.

- `tsc --noEmit` clean, `npm run build` clean.
- `grep -rn bcrypt src/` -> `passwordService.ts` only. `grep -rl config/prisma src/` -> `src/models/` only.
- New code: **27 passed, 0 failed**. Baseline: **21 passed, 6 failed**. The 21 shared passes are the
  no-regression evidence; the 6 are the behaviour this refactor changed:

| check | baseline | now |
| --- | --- | --- |
| `loginAttempts` persisted when the 401 returns | `0` | `1` |
| 4th login after 3 failures | **`200` — lockout never engaged** | `429` |
| `/auth/reset` unknown username | `201 Success resetting user` | `404` |
| `/auth/reset` with no password | `201` | `400` |
| `/auth/login` with no password field | `500` | `401` |

The lockout result is the one worth calling out: because `incUserLoginAttempt` was fire-and-forget,
three sequential failed logins each re-read a counter the previous write had not yet committed, so the
stored count never reached `MAX_LOGIN_ATTEMPTS` and brute-force protection did not engage. Awaiting the
write in `registerFailedLogin` is what fixes it. This was a security defect, not a style problem.

### Phase 4a — `omitPassword` removed rather than relocated

The user pushed back that `omitPassword` was still service-shaped logic in the model, and that it did two
unrelated jobs: strip `password`, and derive `isOAuth`. Both are gone; neither needed a new service.

- **Stripping the hash** became a Prisma column selection. `columnsWithoutPassword` is passed as `select`
  to `createUser` and to the five public reads, so the hash is never fetched in the first place. Choosing
  which columns to read *is* data access, so this belongs in the model — and it is a stronger guarantee
  than the old `delete userCopy.password`: the selected row has no `password` property at all, so
  touching it is a compile error, proved with a throwaway probe:
  `error TS2339: Property 'password' does not exist on type '{ id: number; username: string | null; ... }'`.
  The two `*WithPassword` reads keep the full row and are now the only functions that read the column.
- **`isOAuth` was deleted, not moved.** It had zero readers anywhere in the repo, and
  `ANDROID_CLIENT_GUIDE.md` models `oauthProvider: String?` in its user DTOs without mentioning
  `isOAuth`. It was a derived duplicate of `oauthProvider`, which still ships in every payload, so the
  cheapest correct home for the derivation is the client that actually wants it.
- Removed the two `// Returns password - only use for ...` comments; the function names carry that.

`userModel.ts` is now 201 lines against 245 originally (`-110/+66` on the file), with no crypto, no
response shaping, and no `delete`.

Re-verified after this change: `tsc --noEmit` and `npm run build` clean, harness **32 passed, 0 failed**
(five new checks: no `password` key on single-user, list-user or `/profile` responses; `oauthProvider`
retained on both). The harness logs `isOAuth in payload: false`, which is the one intentional wire change.

### Phase 4b — role loading collapsed to one call site

The six-times-repeated `const roles = await getUserRolesByUserId(user.id); return { ...user, roles };`
is now one helper, and `createUser` no longer asserts `roles: []`:

```ts
const withRoles = async (user: User): Promise<User> => ({
    ...user,
    roles: await getUserRolesByUserId(user.id),
});
```

Every read is `return user ? withRoles(user) : null;`, `getUsers` is
`return Promise.all(users.map(withRoles));`, and `createUser` is `return withRoles(created);` — so a
created user gets its roles loaded from the database like every other path instead of being hard-coded
empty. No generics needed: `password` is optional on `User`, so both the selected row and the full row
satisfy the parameter, which is why the same helper serves the public reads and the two
`*WithPassword` reads.

`getUserRolesByUserId` now has exactly one call site in the file. `userModel.ts` is 165 lines against
245 originally (`-147/+67`).

Re-verified: `tsc --noEmit` and `npm run build` clean, harness **37 passed, 0 failed**. Five new checks
assert roles are loaded rather than assumed — a user holding `ADMIN` comes back with that role and its
`permissions` array, a role-less user gets `[]` rather than a missing key, every row of the list
response has a `roles` array, and the create response carries one too.

### Phase 4c — write paths stopped re-reading their own row

`updateUser` and `setUserPasswordHash` both wrote and then called `getUserById` to fetch the row back:
two `users` queries per call. `prisma.update` already returns the updated row, so both now pass
`select: columnsWithoutPassword` and hand the result to `withRoles`. Every function in the file now
issues exactly one `users` query.

Because `prisma.update` throws `P2025` for a missing row rather than returning null, both signatures
tightened to `Promise<User>`, which exposed three pieces of dead code that had never been reachable —
the old `getUserById` after a successful update always found the row:

- `if (!result) throw UPDATE_FAILED` in `UserProfileService.updateUserProfile`, and its
  `update_failed` -> 400 branch in the route catch.
- `if (!result) throw PASSWORD_UPDATE_FAILED` in `UserProfileService.changeUserPassword`.
- The `UPDATE_FAILED` and `PASSWORD_UPDATE_FAILED` entries in `ERROR_MESSAGES`.

`updateUserProfile` is now `return updateUser(updatedUser);`.

Still one extra query per call for roles: `withRoles` calls `getUserRolesByUserId`, which itself calls
`getRolePermissionsByRoleId` per role. Folding that into the `select` as a nested include would need
`userRoleModel` and `rolePermissions` reworked too, so it stays as it is.

Re-verified: `tsc --noEmit` and `npm run build` clean, harness **44 passed, 0 failed**. The update paths
had no coverage before this change, so seven checks were added: `PUT /profile` returns and persists the
new values without clobbering `loginAttempts`, and `PUT /user/update` returns the row with its `ADMIN`
role and no `password` key, with the admin still able to log in afterwards.

### Not done

- Phase 4d: lifting `UserProfileService` out of `userProfileRoutes.ts` into a service.
- `recipeModel.getRecipes` still swallows Prisma errors and returns `[]` (line 121) — out of scope here.
- `userRoutes` still does its own check-then-create on `username`; the unique index is the real guard.

## Phase 5 — roles folded into the user query

`withRoles` was calling `getUserRolesByUserId`, which called `getRolePermissionsByRoleId` once per role.
Measured with `log: ["query"]` on a temporary Prisma client:

| call | before | after |
| --- | --- | --- |
| `getUserById` (1 user, 2 roles, 3 permissions each) | 7 queries | 5 |
| `getUsers` (8 users) | 39 queries | 5 |
| `getUsers` (43 users) | ~200 (per-user, per-role) | **5** |

The fix is a nested `select`, shared so the shape is declared once:

- `rolePermissions.ts` — `rolePermissionWithPermissionSelect` plus
  `toPermissionsWithRolePermissionId`, which `getRolePermissionsByRoleId` now also uses.
- `userRoleModel.ts` — `userRoleWithPermissionsSelect` nests the above; `toRolesWithUserRoleId` maps a
  row to the existing `RoleWithUserRoleId` shape. `getUserRolesByUserId` uses both, so `/user/:id/roles`
  got the same speedup.
- `userModel.ts` — `columnsWithoutPassword` gained `userRoles: { select: userRoleWithPermissionsSelect }`,
  and `columnsWithPassword` spreads it plus `password: true`, which is what the two `*WithPassword`
  reads now use instead of an unselected `findUnique`. `withRoles` became a **synchronous** mapper, so
  `getUsers` is `users.map(withRoles)` with no `Promise.all`.

Why 5 and not 1: Prisma's default relation strategy issues one query per relation *level*, batched with
`WHERE ... IN (?,?,…)` across all parent rows — `Users`, `UserRoles`, `Roles`, `RolePermissions`,
`Permissions`. Constant in the number of users, which is the property that matters. A single JOIN would
need `relationLoadStrategy: "join"`; it is not exposed for this provider in Prisma 7.3.0 —
`error TS2322: Type 'string' is not assignable to type 'never'` — so 5 batched queries is the floor here.

Verified: `tsc --noEmit` and `npm run build` clean, harness **44 passed, 0 failed** (unchanged), and the
probe asserted the returned shape is identical before and after — `roles=2`, `permissions=3`, with
`userRoleId` and `rolePermissionId` still populated.

## Phase 6 — `include` + `omit` instead of an enumerated `select`

The nested `select` worked but had to list every column it wanted, twice
(`columnsWithoutPassword` and `columnsWithPassword`). Prisma's `omit` says the intent directly, and
`UsersOmit` is GA in the generated client at 7.3.0:

```ts
const withUserRoles = {
    userRoles: { select: userRoleWithPermissionsSelect },
} satisfies Prisma.UsersInclude;

const withoutPassword = { password: true } satisfies Prisma.UsersOmit;
```

- Public reads and all writes: `include: withUserRoles, omit: withoutPassword`.
- `getUserByUsernameWithPassword` / `getUserByIdWithPassword`: `include: withUserRoles` only.

`include` on its own is **not** a substitute for the public reads — it returns every scalar, so the hash
comes back. Confirmed against the emitted SQL:

| read | `password` in SQL |
| --- | --- |
| `getUserById` (include + omit) | absent |
| `getUserByIdWithPassword` (include only) | SELECTED |
| `getUsers` (include + omit) | absent |

Why this is better than the `select` version: the column list is gone, so a new column added to
`schema.prisma` flows through automatically instead of being silently dropped from every response, and
the two parallel lists collapse to one include plus one omit.

Verified: `tsc --noEmit` and `npm run build` clean, still 5 queries per read (unchanged), harness
**44 passed, 0 failed**. Probe also asserted `getUsers` returns 0 rows carrying a `password` key and
every row carrying a `roles` array. `config/prisma.ts` restored — `git diff` on it is empty.

## Phase 7 — recipeModel: N+1 removed, swallowed error removed

`getRecipes` fanned out three model calls per recipe, each of which cost 1-2 queries, and wrapped the
whole thing in `catch { console.log(error); return [] }`.

### Measured (query logging, HEAD `f5c9381` in a worktree on port 3012 vs working tree on 3011)

| call | baseline | after |
| --- | --- | --- |
| `getRecipeById` | 6 queries | 6 |
| `getRecipes` (6 recipes) | 31 queries | 6 |
| `getRecipes` (25 recipes) | 126 queries | **6** |

`getRecipeById` was already 6 and is unchanged — a single recipe was never the problem. The list was,
and it is now constant.

### Swallowed error — demonstrated, not assumed

The route at `recipeRoutes.ts:84` already had its own `try/catch` returning
`500 Error retrieving recipes`, which the model's inner catch made unreachable. Sending
`{ durationMin: "not-a-number" }` to `POST /api/recipe`:

| | baseline | after |
| --- | --- | --- |
| malformed search | `200 []` | `500 {"message":"Error retrieving recipes"}` |
| genuinely empty result | `200 []` | `200 []` |

So a DB failure is no longer indistinguishable from "no recipes", and an actually-empty result still
returns `200 []`.

### What changed

- `recipeIngredientModel.ts` — `recipeIngredientsWithIngredient` (keeps `orderBy: { ingredientId }`),
  `RecipeIngredientRow` derived via `Prisma.RecipeIngredientsGetPayload`, and `toRecipeIngredients`
  which owns the `amount.toNumber()` mapping.
- `recipeTagsModel.ts` — `recipeTagsWithTag`, `RecipeTagRow`, `toRecipeTags`.
- `recipeImageModel.ts` — `recipeImagesInSortOrder` (keeps `orderBy: { sortOrder }`).
- `recipeModel.ts` — `withRecipeRelations` composes the three; `toRecipe` maps one row.
  `getRecipeById`, `getRecipes`, `createRecipe` and `updateRecipe` are each a single query now
  (the last two no longer re-read via `getRecipeById`), and both return `Promise<Recipe>`, which
  made the create route's `if (!recipe)` branch dead — removed.

Row types come from `Prisma.<Model>GetPayload<...>` rather than hand-declared interfaces, so they cannot
drift from the select. Worth retrofitting to `UserRoleWithPermissionsRow` and
`RolePermissionWithPermissionRow`, which are still hand-written.

### Unawaited writes in the update route

`recipeRoutes.ts` PUT called `updateRecipeIngredient` / `createRecipeIngredient` /
`deleteRecipeIngredient` / `createRecipeTag` / `deleteRecipeTag` inside `forEach` without awaiting, then
read the recipe back. Converted to `await Promise.all(...)` over `filter`/`map`.

**Honest limit on this one:** the 15-check CRUD probe (create with relations, update swapping an
ingredient and dropping a tag, assert the response and the database agree, read back, list, delete)
passes on the baseline too. The unawaited writes are a real hazard, but this run produced **no evidence**
they were actually manifesting. Unlike the N+1 and the swallowed error, that fix is on principle only.

### Verified

`tsc --noEmit` and `npm run build` clean. Recipe CRUD probe **15 passed, 0 failed**; auth harness
**44 passed, 0 failed** (no regression). Shape checks confirmed `amount` is still a `number`, joined
`ingredient.name` / `tag.name` still present, and `ingredientId` / `sortOrder` ordering preserved.
Worktree removed, probes deleted, `config/prisma.ts` restored (`git diff` empty).

## Phase 8 — roleModel: same N+1, plus an inconsistent read

`getRoles` called `getRolePermissionsByRoleId` per role. `getRoleById` did the same for one role, and
`getRoleByCode` attached **no permissions at all** — three reads of the same `Role` type, three different
shapes.

### Measured (HEAD `f5c9381` worktree on 3012 vs working tree on 3011, 10 roles x 4 permissions)

| call | baseline | after |
| --- | --- | --- |
| `getRoleById` | 3 queries | 3 |
| `getRoles` (10 roles) | 25 queries | **3** |
| `getRoleByCode` | 1 query, `permissions: undefined` | 3 queries, `permissions: [4]` |

`getRoleByCode` is the one place this costs more rather than less: 1 -> 3 queries, in exchange for a
`Role` that always carries `permissions`. Both callers only read `role.id` — the duplicate-code check in
`roleRoutes.ts:29` and `assignDefaultRole` — and both are cold paths (`assignDefaultRole` runs only
`if (isNewUser)` in the OAuth callback, role creation is admin-only), so the consistency is worth it.
Flagging it because it is a deliberate regression on two paths, not an oversight.

### What changed

- `roleModel.ts` — `withPermissions` reuses `rolePermissionWithPermissionSelect` from Phase 5;
  `RoleRow` via `Prisma.RolesGetPayload`; `toRole` maps one row. All five reads/writes
  (`getRoleById`, `getRoleByCode`, `getRoles`, `createRole`, `updateRole`) are a single query and every
  one returns permissions. `createRole` and `updateRole` no longer return a bare Prisma row.
- Retrofitted the two hand-written row interfaces to derived types, as flagged in Phase 7:
  `RolePermissionWithPermissionRow` and `UserRoleWithPermissionsRow` are now
  `Prisma.<Model>GetPayload<{ select: typeof theSelect }>`. Nothing in `src/models` hand-declares a row
  shape any more.

### Verified

`tsc --noEmit` and `npm run build` clean. New role-routes probe: **9 passed, 0 failed** on the working
tree; the same probe on the baseline gives **7 passed, 2 failed**, the two failures being
`createRole` and `updateRole` responses having no `permissions` field. The duplicate-code check passes on
both, so `getRoleByCode`'s existence use is unaffected. Auth harness **44 passed, 0 failed**.
