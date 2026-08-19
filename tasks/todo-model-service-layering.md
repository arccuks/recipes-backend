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

(pending)
