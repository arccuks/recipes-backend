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
