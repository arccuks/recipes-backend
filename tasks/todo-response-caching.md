# Caching plan: ingredient / tag / recipe list endpoints

## Current state (measured from source, 2026-08-19)

| Endpoint | Method | Handler | Payload shape |
|---|---|---|---|
| `/api/ingredient/` | POST | `ingredientModel.getAll()` | every ingredient **+ every recipe** it appears in (`name, description, duration, portion`) |
| `/api/tag` | POST | `tagModel.getAll()` | every tag **+ every recipe** tagged with it |
| `/api/recipe` | POST | `recipeModel.search(req.body)` | filtered recipes + ingredients + tags + image **paths** |

Constraints that decide the options:

1. **Reads are POST.** Not cacheable by Apache `mod_cache`, not cacheable by the browser HTTP cache, and Express skips conditional-request handling (`fresh()`) for non-GET, so no `304` either.
2. **All are behind `authenticateJWT`** — `Authorization` header on every request.
3. **Responses are not user-scoped.** No query filters by user; every authenticated caller gets identical bytes. One cache entry can serve everybody — this is what makes server-side caching cheap.
4. **`/api/recipe` is a search, not a resource.** Response varies by request body, so there is no URL to key a cache on. Only the empty-filter "all recipes" call is a hot, stable key.
5. **Writes all go through this codebase** (`create` / `update` / `remove` in the three route files), so exact invalidation is possible.
6. **Deploy is FTP of a bundled `dist/` + `package.prod.json`** to managed hosting. Assume no Redis, no memcached, and possibly no permission to edit `httpd.conf`.
7. Images are served separately as files from `/uploads` via `express.static` with **no `maxAge`** — so every image revalidates on every page view.

## Option A — Frontend cache only

Cache in the client (TanStack Query / Angular service / in-memory store) keyed by endpoint + filters.

- **Cost:** zero backend change, no infra.
- **Wins:** removes the round trip entirely on repeat views; works today despite POST.
- **Loses:** per-device and per-tab — cold on every fresh load; does nothing for DB load across N users; cannot be invalidated when an admin edits a tag, so other clients stay stale until their own TTL expires; must be re-implemented in the Android client too.
- **Verdict:** worth having, but not sufficient on its own with more than one client.

## Option B — Apache / `mod_cache` at the web server

- **Blocked as-is.** POST is not cached by `mod_cache` at all. Needs: reads migrated POST → GET, `/api/recipe` filters moved into the query string, and `Cache-Control: public, s-maxage=...` on the responses.
- **Security cost of that `public`:** a stored entry is keyed on the URL, so Apache will serve the whole ingredient/tag/recipe catalog to requests with a missing or invalid token. Only acceptable if we consciously decide the catalog is public data.
- **Also:** no application-side invalidation — a recipe edit stays invisible until `s-maxage` expires, unless we can reach `mod_cache`'s purge interface (unlikely on managed hosting).
- **Verdict:** not a config one-liner. Revisit only after the API redesign in Option E.

## Option C — Backend in-process cache (recommended)

A small TTL map in the Node process, read *after* `authenticateJWT` so auth is never bypassed.

- **C1, TTL only:** e.g. 60s per key. Dead simple, staleness bounded by the TTL.
- **C2, TTL + write invalidation:** create/update/delete on tag, ingredient, recipe or the join tables busts the affected keys. Since data changes rarely and every write path is in this repo, hit rate approaches 100% while staying effectively fresh. Cache key for `/api/recipe` = canonicalised `req.body`, with a bounded entry count so unusual filter combinations cannot grow the map without limit.
- **Cost:** one new service (~60 lines), no dependency, no infra, no API change. Benefits every client including Android at once.
- **Caveat:** cache lives per process — if hosting ever runs multiple instances each holds its own copy, and the TTL bounds how far they can diverge. Fine at this scale.
- **Verdict:** best fit for the constraints. Start with tag + ingredient + empty-filter recipe list.

## Option D — Make the queries cheaper instead

The tag and ingredient endpoints each ship *every recipe* for *every* tag/ingredient (`withRecipes` include in `tagModel` / `ingredientModel`). If the frontend only renders filter chips from `{id, name}`, dropping that `include` shrinks the payload and the join far more than caching a bloated response would.

- **Verdict:** check what the frontend actually consumes before building any cache. If the `recipes` array is unused, this is the root-cause fix and may remove the need for a cache entirely.

## Option E — Migrate reads to GET (unlocks the standard HTTP stack)

`POST` for reads is the single thing blocking browser cache, `304` revalidation, and Apache. With GET:

- ETag + `304 Not Modified` on tag/ingredient becomes near-free — derive the ETag from a version counter bumped on write rather than hashing the body.
- `Cache-Control: private, max-age=...` is honoured by the browser without exposing anything to shared caches.
- Apache (Option B) becomes viable if we also accept `public`.
- **Cost:** breaking API change across the web and Android clients; `/api/recipe` filters must move to the query string.
- **Verdict:** the right long-term shape, but a separate migration — not part of this task.

## Option F — `/uploads` static cache headers (do regardless)

Image files never change once written (`syncRecipeImages` writes new files rather than mutating). Adding `maxAge` + `immutable` to the `express.static` mount, or an Apache `ExpiresByType` on that path, removes a revalidation round trip per image per page view. This is likely where most of the actual bytes and latency are, not the JSON.

- **Cost:** one line. No downside given write-new-file semantics.

## Premise correction (2026-08-19, after review)

The three queries are already cheap. The goal is **not** to avoid DB work — it is to avoid
the *call and its payload* when nothing changed. That demotes Option C: a server-side cache
saves a cheap query while the request still crosses the network and still ships the full
body, so it buys almost nothing here.

What the goal actually needs is a **change signal** the client can check cheaply, plus
**client-side persistence** so a reload does not discard the data.

### Blocker: no change signal exists yet

`Recipes`, `Tags`, `Ingredients` and all three join tables have **no `updatedAt` or
`createdAt` column** (prisma/schema.prisma). So:

- `MAX(updatedAt)` is unavailable.
- `COUNT(*) + MAX(id)` is **not sufficient** — it misses in-place edits (renaming a tag,
  editing a recipe description, reordering images). This is the tempting wrong answer.

Signal options:

- **S1 — in-memory revision counter per collection**, bumped in the write paths. Zero DB
  cost, no schema change. Resets on restart/deploy, so clients refetch once per deploy.
- **S2 — `DataVersions` table** (collection, version), bumped on write. Durable across
  restarts and multiple processes; one tiny indexed read serves the check. *Recommended.*
- **S3 — add `updatedAt` to six tables** and use `(COUNT(*), MAX(updatedAt))` as a
  composite stamp (count catches deletes, timestamp catches edits). Same outcome as S2 for
  more migration work.

### Client protocol options

- **P1 — one version endpoint.** `POST /api/data-version` returns
  `{ tags, ingredients, recipes }`. Client refetches only the collections whose number
  moved. Steady state: **one ~60-byte request replaces all three list calls.** *Recommended.*
- **P2 — conditional payload per endpoint.** Client sends its known version with each list
  request; server answers `204` when unchanged. Saves the body but still costs three round
  trips. Avoid returning a literal `304` to a `POST` — nonstandard, and some clients and
  proxies mishandle it.
- **Refinement:** piggyback the version numbers onto the existing login/refresh response, so
  the common flow adds *zero* extra requests.

**Client persistence is mandatory for this to pay off** — without localStorage/IndexedDB on
web and Room/DataStore on Android, a reload discards the lists and the version check saves
nothing on cold start.

## Suggested sequence

- [ ] Measure first: response time and payload size for the three endpoints against production data, so we optimise the real bottleneck
- [ ] Confirm whether the frontend uses the `recipes` array on tags/ingredients — if not, do Option D
- [x] Option F — `/uploads` cache headers (done)
- [ ] S2 + P1 — `DataVersions` table, bumped on write, exposed via one `/api/data-version` endpoint
- [ ] Option A — persistent client cache (localStorage/IndexedDB, Room/DataStore) keyed by those versions
- [ ] ~~Option C2 — in-process TTL cache~~ — demoted, see premise correction: queries are already cheap
- [ ] Option E — schedule the POST → GET read migration separately; it unlocks B and ETags

## Review

**Option F implemented** — [src/index.ts](../src/index.ts) now mounts `/uploads` with
`maxAge: UPLOAD_CACHE_MAX_AGE_MS` (one year) and `immutable: true`.

Safe because upload paths are never reused: `saveFileToFileSystem` names every file
`image_<timestamp>_<uuid>.<ext>`, and `syncRecipeImages` writes new files and deletes
removed ones rather than overwriting in place. A given URL therefore always maps to the
same bytes, which is exactly the contract `immutable` asserts.

Verified against a running server on port 3010:

- `GET /uploads/image_1743356061390.png` → `200`, `Cache-Control: public, max-age=31536000, immutable`
- Same request with `If-None-Match` → `304 Not Modified`, empty body

`npm run lint` clean. `npx tsc --noEmit` reports only the four pre-existing
`sharp` namespace errors in `src/services/imageService.ts`, an untouched file.

Effect: browsers stop revalidating recipe images entirely for a year instead of issuing a
conditional request per image per page view. The `304` path remains for clients that
ignore `immutable` or send a conditional request anyway.

Remaining items (D, C2, A, E) are still planning-only.
