# Lessons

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
