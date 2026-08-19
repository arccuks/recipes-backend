# Support multiple recipe images (carousel)

## Context

A recipe could hold exactly one image: `Recipes.image` (VARCHAR(255) path) written from a single base64
`imageData` field on the create/update payloads. The frontend needs a carousel, so a recipe must carry an
ordered list of images.

Decisions taken with the user:

- Normalized child table `RecipeImages`; the old `Recipes.image` column is migrated into it and dropped.
- Clean break in the API - no legacy `image` / `imageData` fields kept.
- Max 10 images per recipe.

## API contract

Order of the `recipeImages` array is the carousel order - the array index becomes `sortOrder`. Naming follows
the existing `recipeIngredients` / `recipeTags` convention.

```jsonc
// POST /api/recipe/create, PUT /api/recipe/:id
{
  "name": "...", "description": "...", "duration": 30, "portion": 4,
  "recipeIngredients": [...],
  "recipeTags": [...],
  "recipeImages": [
    { "id": 12 },                                   // keep existing, now first
    { "imageData": "data:image/jpeg;base64,..." }    // new upload
  ]
}
```

- item with `id` -> kept, `sortOrder` re-synced to its index (ids of other recipes are ignored)
- item with `imageData` -> compressed + written to `uploads/`, row created
- existing row absent from the array -> row deleted and its file unlinked
- more than 10 items -> `400 { message: "Maximum 10 images per recipe" }`

Responses (`getRecipeById`, `getRecipes`) carry `recipeImages: [{ id, recipeId, path, sortOrder }]` ordered by
`sortOrder`, and no longer carry `image`.

## Plan

- [x] `prisma/schema.prisma`: drop `Recipes.image`, add `RecipeImages` model (cascade delete, `FK_RecipeImages_Recipes`)
- [x] Adopt Prisma Migrate: `prisma/migrations/0_baseline` (the pre-carousel schema, recorded not executed on
      existing databases), `*_add_recipe_images` (create table + copy `image` values, additive only),
      `*_drop_recipes_image_column` (catch-up copy + `DROP COLUMN image`)
- [x] `src/models/recipeImageModel.ts`: `RecipeImage`, `RecipeImageInput`, get/create/updateSortOrder/delete
- [x] `src/models/recipeModel.ts`: `Recipe.recipeImages`, new `RecipeInput` payload type, images loaded in
      `getRecipeById` / `getRecipes`, `image` dropped from create/update
- [x] `src/services/recipeImageService.ts`: `MAX_RECIPE_IMAGES`, `exceedsRecipeImageLimit`, `syncRecipeImages`,
      `deleteRecipeImageFiles`
- [x] `src/services/fileService.ts`: unique upload filenames (`image_<ts>_<uuid>.<ext>`)
- [x] `src/routes/recipeRoutes.ts`: image-count validation, `syncRecipeImages` on create/update, file cleanup on delete
- [x] `src/index.ts`: body limit 20mb -> 50mb (base64 payloads are parsed before compression runs)
- [x] Verify: migration on local DB, `prisma db push` no-op, typecheck, lint, build, live CRUD run

## Fixed along the way

- `saveFileToFileSystem` named files `image_${Date.now()}.ext`, so two images saved inside the same
  millisecond overwrote each other - now suffixed with a uuid.
- The delete route guarded on `recipe.imageData`, which only ever exists on request bodies, so image files
  were never removed from disk - now every image file of a deleted recipe is unlinked.
- `POST /create` fired ingredient/tag writes without awaiting them, so the response never included them and
  rejections were unhandled - now awaited, and the response is a fresh `getRecipeById`.

## Frontend / deploy notes

- `recipe.image` no longer exists in responses and `imageData` is no longer accepted; the client reads
  `recipe.recipeImages[].path` and sends `recipeImages`.
- Migrations are versioned with Prisma Migrate now, so `_prisma_migrations` records what ran. The dev
  database was baselined with `prisma migrate resolve --applied` for all three migrations (it already had the
  final shape). Prisma's own diff drops the column *before* creating the table, so both carousel migrations
  are hand-authored in the safe order.
- Prod rollout is two-phase, so there is no window where code and schema disagree (the GitHub Actions deploy
  does not touch the database, so these run from a dev machine against the prod DB):

  ```bash
  # 1. record the structure prod already has - no DDL runs
  npx prisma migrate resolve --applied 0_baseline

  # 2. additive phase: creates RecipeImages and copies existing images.
  #    The live old dist keeps working because Recipes.image is still there.
  npx prisma db execute --file prisma/migrations/<ts>_add_recipe_images/migration.sql
  npx prisma migrate resolve --applied <ts>_add_recipe_images

  # 3. deploy the carousel dist and verify it - the leftover image column is inert for the new client

  # 4. irreversible phase: re-copies anything the old dist wrote in between, then drops the column
  npx prisma migrate deploy
  ```

  Step 2 uses `db execute` + `resolve` rather than `migrate deploy` because `deploy` applies every pending
  migration at once, which would drop the column while the old dist is still live.

## Review

### Files changed

- `prisma/schema.prisma` - `Recipes.image` removed, `RecipeImages` added
- `db/migrate-recipe-images.sql` (new) - one-shot migration, also normalizes backslash paths written by a
  Windows dev box (`REPLACE(image, CHAR(92), '/')`)
- `src/models/recipeImageModel.ts` (new), `src/services/recipeImageService.ts` (new)
- `src/models/recipeModel.ts`, `src/routes/recipeRoutes.ts`, `src/services/fileService.ts`, `src/index.ts`

### Verification performed

- Migration applied to the local DB: `image` column dropped, 3 existing images copied with `sortOrder` 0.
- Script re-run against a throwaway `migration_check` database seeded pre-migration: forward-slash path kept,
  backslash path normalized, `NULL` and empty images skipped, column dropped. Database then dropped.
- `npm run prisma:push` reports "already in sync with the Prisma schema" - the SQL and the schema agree.
- `npx tsc --noEmit` clean, `npx eslint` clean on all changed files, `npm run build` succeeds.
- Live run against `npm run dev` on port 3010, 23/23 checks passed:
  create with 2 images (one 3.7 MB PNG compressed to 391 KB), distinct uuid filenames, forward-slash paths,
  files on disk, image served over `/uploads`, no `image` field in the response; update with reorder + drop +
  new upload (dropped file unlinked, kept file untouched, `sortOrder` re-synced); 11 images -> 400 with
  nothing written; list endpoint carries `recipeImages`; delete removes rows (cascade) and every file.

### Prod rollout status (2026-08-18)

- [x] Phase 1 applied to prod: `prisma db execute` ran `20260818142820_add_recipe_images`, then
      `migrate resolve --applied` recorded `0_baseline` and that migration.
      Verified: 12 recipes, 5 with an image, 5 rows in `RecipeImages`, 0 not copied, 0 backslash paths.
      `Recipes.image` is still present, so the live old dist keeps working.
- [x] `prisma migrate status` on prod: only `20260818142920_drop_recipes_image_column` pending.
- [ ] Deploy the carousel dist (backend) **together with the updated frontend** - the API is a clean break:
      no `image` field, no `imageData`, clients read `recipeImages[].path` and send `recipeImages`.
- [ ] Verify the carousel against prod, then run `npx prisma migrate deploy` for the column drop.
      Do not run it before the deploy: the currently live dist still selects `Recipes.image`.

### Notes for the user

- `npm run db:up` fails on this machine: line 1 of `.env` is a SQL-tool artifact
  (`-- Active: ...@@localhost@3306@recipes`) and docker compose cannot parse it. Removing that line fixes it;
  the container was started with `docker compose --env-file <empty>` for this verification.
- Docker Desktop and the `recipes-mariadb` container were started during verification and left running.
