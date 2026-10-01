# Lessons

## When asked for an abstraction, build the full-strength version

**Correction (2026-08-19):** Asked to make a framework for `src/models`, I built the factory but kept
the old surface out of caution — flat `getRoleById`-style exports preserved by destructuring, and a
hand-written `toCreateData` / `toUpdateData` pair per model. The user came back twice: the names should
be unified (`roleModel.getById`), and the domain type should be passed in so the rest derives. Both
were the point of the request; I had delivered the timid half.

**Rule for myself:** "Minimal impact" governs *behaviour*, not *API shape*. When the ask is explicitly
to build an abstraction, take it to its conclusion in the first pass:

- unify the call vocabulary instead of preserving per-model names; touching nine call sites is cheap
  and `tsc` proves it complete
- derive types from the one annotation the model already has (a row mapper) rather than restating them
  as explicit generics and data mappers
- keep the old surface only when something outside the repo depends on it, and say so
- if there is a real reason for the conservative variant, name it and offer the full version — do not
  silently ship the smaller one

**Also learned, concretely:** `Prisma.Args<D, "create">["data"]` is useless for this — its `XOR` union
makes `keyof` collapse to `never`, and it cannot be indexed while `D` is still generic. Deriving
writable fields from the domain type intersected with the row type
(`Exclude<keyof Entity & NonArrayKeys<Row>, "id">`) is stricter *and* simpler: it rejects typos,
relation names, `id`, and columns from other tables. Prove a constraint like that with a throwaway
file of deliberate mistakes and check each one fails to compile — a constraint that silently widens to
`string` looks identical to one that works until it lets a bad field through.

## No code comments — code must be self-explanatory

**Correction (2026-08-17):** I added explanatory comments (JSDoc blocks and inline notes) to
`oauthService.ts`, `OAuthConsts.ts`. The user reminded me that this project's rule is no code
comments; the code has to explain itself.

**Rule for myself:** Write zero comments in this repo. When a comment feels necessary, that is a
signal to rename or extract instead:

- explanation of a condition → extract a named predicate/helper
  (`name && name !== username` → `nameUnlessItRepeatsUsername(...)`)
- explanation of a constant → name the constant for its role
  (`OAUTH_DEFAULT_ENDPOINT_PATHS` + "used when discovery fails" → `OAUTH_FALLBACK_ENDPOINT_PATHS`)
- explanation of a string concat → wrap it (`onAuthServer(path)`)
- explanation of lookup precedence → let the sequence of well-named calls read as the order

Do not carry over the surrounding style as license either: some older files in this repo still
contain comments, but new code must not add them. Design docs and rationale belong in
`tasks/todo.md`, not in the source.

## Verify by running, not by reading - and diff against the pre-change code

**Session (2026-08-19):** Diagnosing a production `403` from `/api/auth/refresh`, I read the code and
correctly identified the `(userId, deviceInfo)` session key as the root cause. But two things in my account
were wrong until a real end-to-end run corrected them, and one bug in my own fix survived review:

- I said the concurrent-refresh loser got a `403`. Running the pre-fix code showed a **500** -
  `prisma.update` threw `DriverAdapterError: Record has changed since last read` and nothing caught it.
- My grace-window fix did not actually fix the race: the loser read the grace map before the winner wrote
  to it. Only a live three-way parallel request exposed it. Coalescing onto one in-flight promise fixed it.
- `lastUsed` is `DateTime(0)`, so second-precision ties made my new per-device cap delete the row it had
  just created. Reading the code did not reveal this; a test that logged in 8 times in one second did.

**Rules for myself:**

- Column precision is behaviour. Before ordering by a `DateTime` to pick a winner, check the declared
  precision in `schema.prisma` and add a monotonic tie-break (`id`) when it can tie.
- An in-memory coordination map does not order two concurrent awaits. If concurrent callers must agree on
  one result, coalesce them onto a single promise; do not rely on one having written state before the other
  reads it.
- Always run the new test against the stashed pre-change code (`git stash push src/`). It proves the bug was
  real, proves the fix is what changed the outcome, and catches wrong claims in my own explanation.
- Assert on the specific branch, not just the status code. My first expiry test seeded a hash with no
  matching plaintext, so it exercised `unknown_token` while claiming to prove `expired_token`. Logging the
  rejection reason and asserting on it is what surfaced this.

## Layer boundaries: a model does data access, nothing else

**Correction (2026-08-19):** The user asked me to check `src/models` for logic belonging in a service,
pointing at `bcrypt.hash` inside `userModel.createUser`. Correct — and the same misplacement had spread:
the bcrypt cost factor `10` was written in five files across models, routes and a service, and
`loginAttemptModel.checkBlocked` held the lockout threshold while `authHelperService` queried
`prisma.loginAttempts` directly in the opposite direction.

**Rules for myself:**

- A model may build a query, call Prisma, map a row to a domain type, and own a transaction boundary.
  It may not run crypto, decide policy, or shape a response. A service must not import `config/prisma`.
  Check both directions - a service reaching into Prisma is the same defect mirrored.
- When one function takes a plaintext and its sibling takes a hash, that asymmetry is the bug, not a
  detail. Grep the primitive (`bcrypt`, `jwt.sign`, `crypto.createHash`) across `src/` before believing
  a single call site is the whole problem.
- Misplaced logic hides defects, because nobody reviews it where it does not belong. Both bugs I found
  this time were inside misplaced code: a swallowed error in `resetUserPassword` that made
  `/auth/reset` answer `201` for an unknown username, and a fire-and-forget `incUserLoginAttempt` whose
  un-awaited write meant the lockout **never engaged** - three failed logins each re-read a counter the
  previous write had not committed. Reading the code did not show that; running it did.
- Do not `git stash` to get a baseline when the working tree is being edited concurrently (files here
  changed on disk twice mid-session). Use `git worktree add <tmp> HEAD` with junctions for
  `node_modules` and `src/generated/prisma`, run the old server on a second port, and point the same
  script at both. Nothing in the user's tree is touched.
- Prefer deleting a misplaced concern to relocating it. When the user objected to `omitPassword` living
  in `userModel`, the reflex answer was "move it to a serializer service". The better answer was that
  neither half needed to exist: stripping a column is a Prisma `select` (data access, so it stays in the
  model, and the field becomes a compile error rather than a runtime `delete`), and the derived
  `isOAuth` flag had no reader anywhere and duplicated `oauthProvider`, which already ships in the same
  payload. Before designing a new home for logic, check whether anything consumes its output at all.
- A helper that needs "and" to describe it (omit the password **and** set the OAuth flag) is two
  helpers, and usually one of the two is dead.
- Do not accept an N+1 as "one extra call" without counting. `withRoles` looked like a single extra
  query; `log: ["query"]` showed `getUsers` issuing 39 queries for 8 users, because roles were fetched
  per user and permissions per role. Temporarily adding `log: ["query"]` to the Prisma client and
  counting between printed markers is cheap, and it turns a guess into a number.
- Prisma's nested `select`/`include` does not emit one JOIN; it emits one batched
  `WHERE id IN (...)` query per relation level. That is still the fix - the count becomes constant in
  the number of rows instead of linear. Do not promise a single SQL statement:
  `relationLoadStrategy: "join"` is not exposed for the MariaDB provider in Prisma 7.3.0.
- Reach for `omit` before an enumerated `select` when the goal is "everything except X". An enumerated
  select silently drops any column added to the schema later; `omit: { password: true }` keeps new
  columns and states the intent. `include` alone is not equivalent - it selects every scalar, so it
  would put the password hash back. Check the emitted SQL, not just the returned object, when claiming
  a column is excluded.
- `Prisma.<Model>GetPayload<{ include/select: typeof theSelectConst }>` derives a row type that cannot
  drift from the query. Prefer it to hand-declaring a structural row interface, which is what
  `shopProductPriceModel` does and what I copied at first.
- Measure the single-item case separately from the list case. `getRecipeById` was 6 queries before and
  after; only `getRecipes` improved (126 -> 6 at 25 recipes). Reporting one number for both would have
  overstated the fix.
- An inner `catch { return [] }` in a model can make a route's own error handler unreachable. Check
  whether the caller already handles the failure before adding - or keeping - a swallow.
- A model method whose name states an intent (`setPasswordHash`) rather than a data operation is a
  service verb that leaked into the data layer. The factory already has `update`; the reason the
  hand-rolled prisma call existed was that `password` was left out of `updateFields`. Folding it back
  in means the omission stops guarding anything - so check every caller of the generic `update` first.
  `PUT /api/user/update` spread `req.body` straight into it, so widening the whitelist without also
  picking explicit fields in that route would have let a client overwrite a hash with plaintext.
- `updateFields` is a mass-assignment whitelist, not just a type hint. Adding a column to it is a
  security decision, and it is only safe while no route hands the model an unfiltered request body.
- A model method that stamps its own values is service logic wearing a data-layer name. `claimSlot`
  hand-rolled `prisma.update` only to add `lastUsed: new Date()`; every column it wrote was already in
  `updateFields`, so the factory's `update` covered it once the service passed `lastUsed` itself. Test
  for this: strip the invented values from the method body and ask what is left besides
  `where: { id }` + `data`.
- Removing `userId` from `updateFields` was what made the partial `update({ id, ... })` typecheck -
  `UpdateInput` keeps non-nullable columns required, and `userId` is the only non-nullable writable one.
  That is not a workaround: a refresh-token row's owner must never be reassignable, so the type error
  was pointing at a whitelist that was too wide.
- Keep a hand-written write only when the factory cannot express its *shape*, not when it merely
  differs in *content*. `updateMany` with a hash predicate returning `count === 1` is a compare-and-swap
  that `update` (findUnique by id, throws on miss) genuinely cannot do. Even then, have it take the
  factory's own update input (`Parameters<typeof base.update>[0]`) instead of a bespoke positional list,
  so it reads as `update` plus a condition and cannot drift from `updateFields`.
- The user's editor saves over files mid-turn. A model edit was silently reverted on disk between the
  write and the typecheck (only `tsc` caught it, via "property does not exist"). Re-read or re-verify
  after editing a file that is open in the IDE; do not trust a printed post-write `cat`.

## "Last login" here means last activity - pin down which event a timestamp should track

**Correction (2026-10-02):** Asked for a `lastLogin` per user on the user list, I first used the refresh
token's `lastUsed` (right idea), then talked myself into "a true login history" on `LoginAttempts`
(password entry only). The user wanted the opposite: the last time the user was *active*, where a silent
token refresh counts. I had built a migration for the wrong event.

**Rules for myself:**

- When a request names a timestamp ("last login", "last seen", "updated"), list the events that could
  move it (password entry, OAuth, token refresh, logout) and confirm which ones count before proposing a
  schema change. A field name the user offers is a guess at the meaning, not the spec.
- Store a fact about a user on the user. Refresh token rows are deleted by logout, expiry and device
  removal, so anything derived from them silently vanishes; a column on `Users` stamped in
  `tokenService` (the one path every login and refresh goes through) does not.

## Blind writes to a shared row: `updateMany`, not `update`

**Session (2026-10-02):** Stamping `Users.lastActivityAt` with `prisma.users.update` made 8 of 30
concurrent refreshes (two sessions, same user) fail with MariaDB `1020 Record has changed since last
read`, *after* the token had rotated - a logged-out user. `update` reads the row inside a transaction
first, and MariaDB 11.8 snapshot isolation rejects the second writer. `updateMany({ where: { id } })` is
a single `UPDATE` with no read; 100 of 100 concurrent refreshes then succeeded.

**Rule for myself:** Any write that can race on the same row (per-user stamps, counters) and does not
need the row back must use `updateMany`. Prove it with parallel requests, not by reading.
