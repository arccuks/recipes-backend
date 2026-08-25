# Align update routes on `PUT /:id`

## Context

Frontend reported `PUT https://api.receptes.nextbytes.dev/api/user/5` returning `404 NOT FOUND`.

Not a payload problem and not a frontend bug. The shared frontend hook `useApi.update` builds its request as
`makeRequest("put", item?.id)` -> `PUT /api/<endpoint>/<id>`, which is the REST shape four of the six CRUD
routers already served. `user` and `permission` were the outliers: they only registered `PUT /update` with the
id in the body, so `PUT /api/user/5` matched no route and Express fell through to the 404 handler.

```
tag, ingredient, role, recipe   PUT /:id       <- frontend works
user, permission                PUT /update    <- frontend 404s
```

Because nothing in either repo ever called `/update`, **user editing and permission editing were both silently
broken in production** — the same latent bug, reported only for users.

A second inconsistency in the same handlers: the four routers that did serve `PUT /:id` never read
`req.params.id`. They passed `req.body` straight to `model.update()`, which keys its `where` clause off
`input.id`. So `PUT /api/tag/999` with body `{ id: 3 }` updated tag 3 — the path id was decorative.

## Scope

Update routes only. Read verbs were left alone deliberately: every frontend list page and Select component
destructures `post: get` from `useApi`, so the reads-over-POST convention is load-bearing across the whole
frontend and changing it is a separate, breaking, cross-repo task.

## Plan

- [x] `userRoutes`: `PUT /update` -> `PUT /:id`, id from `req.params`
- [x] `permissionRoutes`: `PUT /update` -> `PUT /:id`, id from `req.params`
- [x] `tagRoutes`: path id authoritative
- [x] `ingredientRoutes`: path id authoritative
- [x] `roleRoutes`: path id authoritative
- [x] `recipeRoutes`: path id authoritative (bound once at the top so all four downstream
      `updatedRecipe.id` reads inherit it)
- [x] Confirm no caller of the old `/update` paths remains in either repo
- [x] `tsc --noEmit` and `eslint .` clean
- [x] Dump the live router stacks and confirm the registered paths

## Review

All six CRUD routers now expose `PUT /:id` with the path id as the single source of truth:

```
PUT /api/user/:id
PUT /api/user/:id/password
PUT /api/permission/:id
PUT /api/tag/:id
PUT /api/ingredient/:id
PUT /api/role/:id
PUT /api/recipe/:id
```

Verified by importing the real routers and walking `router.stack`, with `DB_MODE=LOCAL` so nothing could reach
the production database and no queries ran.

No frontend change is required — `recipes-front` was already calling these paths. Grep confirmed zero callers
of `/user/update` or `/permission/update` in either repo, so removing them breaks nothing.

`PUT /api/user/:id` and `PUT /api/user/:id/password` do not conflict: Express matches on segment count.

### Not addressed

- The whole API still reads over POST (`POST ""` for list, `POST /:id` for one) and creates via
  `POST /create` rather than `POST ""`. Out of the agreed scope; needs coordinated frontend work.
- `recipeRoutes` `PUT /:id` now forces the recipe id from the path, but the nested `recipeIngredients` and
  `recipeTags` still carry their own `recipeId` from the request body. If a client ever sent a path id that
  disagreed with the body, children would attach to the body's recipe. Pre-existing; worth a guard that
  rejects a path/body id mismatch with a 400 rather than silently reconciling.
