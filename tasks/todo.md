# Prevent duplicate tags, ingredients and recipes

## Context

A spammed "add" button on the recipe form created **six identical recipes**. Nothing in the stack
prevented it: `Tags.name`, `Ingredients.name` and `Recipes.name` had no unique constraint, and neither
did the junction tables `RecipeTags(recipeId, tagId)` / `RecipeIngredients(recipeId, ingredientId)`.

The decisive point is that an application-level "does this already exist?" check **cannot** fix a
spammed button. Six clicks arrive as six concurrent requests; all six would run `findFirst`, all six
would see nothing, and all six would insert. Only a database unique index serializes them. So this is
a schema fix, and the application layer's only job is to turn the resulting Prisma `P2002` into a
readable `409` instead of a `500`.

Decisions taken with the user: recipes are duplicates when the **name** matches; duplicates answer
**409**; the migration **auto-merges** rows that already existed.

The schema collation is `utf8mb4_unicode_ci`, so all of these comparisons are case- and
accent-insensitive for free — `"Pankūkas"`, `"pankukas"` and `"PANKŪKAS"` are one name, both to the
migration's `GROUP BY` and to the index afterwards.

## Plan

- [x] `schema.prisma`: `@unique` on `Tags.name`, `Ingredients.name`, `Recipes.name`
- [x] `schema.prisma`: `@@unique` on `RecipeTags(recipeId, tagId)` and
      `RecipeIngredients(recipeId, ingredientId)`
- [x] Hand-written migration `20260904174256_unique_names` that merges existing duplicates first
- [x] `prismaErrorService.isDuplicateEntryError` — the one place `P2002` is named
- [x] `409` on tag/ingredient create + update, and recipe create + update
- [x] Roll back a half-created recipe so a unique name cannot be stranded
- [x] Prove the six-row bug against unchanged `HEAD`, then prove the fix
- [x] `tsc --noEmit` and `eslint .` clean, zero `migrate diff` drift

## Migration ordering

Order matters, because repointing junction rows onto a surviving parent can itself produce duplicate
junction pairs:

1. **Recipes** — delete non-survivors; cascades clear their junction and image rows.
2. **Tags** — repoint `RecipeTags.tagId` to the survivor, then delete the losers.
3. **Ingredients** — repoint `RecipeIngredients.ingredientId` **and**
   `ShopProductPrices.ingredientId`, then delete the losers.
4. **Junction tables** — dedupe `RecipeTags` / `RecipeIngredients`, keeping `MIN(id)` per pair.
5. Create the five unique indexes.

Two SQL details that are load-bearing:

- Every delete uses `DELETE alias FROM tbl JOIN (SELECT ... GROUP BY ...)`. The natural
  `WHERE id NOT IN (SELECT MIN(id) FROM same_table ...)` is rejected by MariaDB with **error 1093**.
- The `RecipeIngredients` junction dedupe joins with the null-safe **`<=>`**, not `=`. Both columns
  are nullable; plain `=` yields `NULL` for an unlinked row and would skip exactly the rows the index
  cannot key, while `GROUP BY` does collapse `NULL`s into one group.

## No pre-check, by design

No `findFirst` guard was added anywhere. It would be redundant with the constraint and would add a
second code path that is wrong precisely in the concurrent case that prompted this work. The index is
the check; `isDuplicateEntryError` only chooses the status code.

## Review

### Verified against a real database, not by reading

Baseline built with `git worktree add` at `HEAD` (not `git stash`), its own generated client, its own
server on port 3011, and the **pre-migration dump restored into a separate `recipes_baseline`
database** — necessary because the working database already had the indexes, so `HEAD` alone would not
have reproduced anything.

Same six-parallel-request script against both:

| endpoint | `HEAD` (baseline) | with fix |
| --- | --- | --- |
| `POST /api/tag/create` | `{"201": 6}` → 6 rows | `{"201": 1, "409": 5}` → 1 row |
| `POST /api/ingredient/create` | `{"201": 6}` → 6 rows | `{"201": 1, "409": 5}` → 1 row |
| `POST /api/recipe/create` | `{"201": 6}` → 6 rows | `{"201": 1, "409": 5}` → 1 row |

The baseline column is the reported bug, reproduced exactly.

### Migration exercised on real data

Seeded three same-name recipes, a case-variant tag, a case-variant ingredient with a
`ShopProductPrices` row, and a repeated `RecipeTags` pair. The local database also already held a
**genuine** duplicate ingredient (`Kviešu milti`, ids 38/66) that this merged.

After `migrate deploy`: every duplicate group collapsed, zero duplicates remained in all five tables,
and — the point of the repointing — `ShopProductPrices` total stayed at **743 with nothing deleted**,
the seeded price simply moving to the surviving ingredient. `RecipeIngredients` lost exactly one row,
the repointed pair that collided with an existing link: the ordering hazard above, doing its job.

### Rollback path

Forcing the link step to fail (`ingredientId: 987654` → FK violation) returned `500`, left **no**
recipe row and no orphan link, and the same name was then accepted with `201`. Without this, a unique
name could have been permanently held by an invisible half-created recipe.

### Index side effect worth knowing

Creating the composite unique indexes made MariaDB **silently drop** `FK_RecipeTags_Recipes` and
`FK_RecipeIngredients_Recipes` — the new index's leftmost prefix `(recipeId)` already serves the
foreign key, so the old index was redundant. The FK constraints themselves remain and were confirmed
still enforced (error 1452 on a bad insert). The now-false `@@index` declarations were removed from
`schema.prisma`, which also cleared a **pre-existing** drift of the same kind on
`FK_UserRefreshTokens_Users` (caused the same way by `IX_UserRefreshTokens_UserDevice`).

`prisma migrate diff --from-config-datasource --to-schema` now reports **"No difference detected."**
It previously reported drift, so this check is usable as a signal again.

All test rows, the throwaway test user, the baseline database and the worktree were removed;
`node_modules` was verified intact after the worktree teardown.

## Deployment — needs a manual step

CI ships only the bundle; there is no migrate step. **Run the migration against production by hand.**
Shipping the code alone is not harmful but accomplishes nothing: without the indexes `P2002` never
fires and duplicates keep being created.

Before running it, note that it **deletes** duplicate recipes irreversibly — take a dump first. It
also leaves the deleted recipes' image files orphaned under `./uploads/`; the rows go, the files stay.

## Follow-ups not done

- `UserRoles(userId, roleId)` and `RolePermissions(permissionId, roleId)` have the same missing
  constraint and the same spam exposure.
- `RecipeIngredients.recipeId` / `ingredientId` are nullable, and MariaDB permits repeated `NULL`s in
  a unique index, so `(NULL, NULL)` rows can still duplicate. Making them `NOT NULL` also touches the
  `RecipeIngredient` domain type.
- The frontend should still disable the submit button while a create is in flight. The `409` makes the
  backend correct; it does not make six requests a good idea.
