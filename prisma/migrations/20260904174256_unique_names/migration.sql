-- The unique indexes at the end of this file cannot be created while duplicate rows exist, so every
-- statement above them collapses each duplicate group onto its lowest id. Order matters: repointing
-- junction rows onto a surviving parent can itself produce duplicate junction pairs, so the parents
-- are merged first and the junction tables are deduped afterwards.

-- Every delete uses the `DELETE alias FROM table JOIN (SELECT ... GROUP BY ...)` form. The
-- equivalent `WHERE id NOT IN (SELECT MIN(id) FROM same_table ...)` is rejected by MariaDB with
-- error 1093, because the subquery reads the table being deleted from.

-- The schema collation is utf8mb4_unicode_ci, so GROUP BY and the unique indexes agree on what
-- counts as the same name: "Pankūkas", "pankukas" and "PANKŪKAS" are one group here and one key
-- afterwards.

-- Dedupe: recipes duplicated by a resubmitted create form. Cascades clear the losers' RecipeTags,
-- RecipeIngredients and RecipeImages rows. Their uploaded files under ./uploads/ are left behind as
-- orphans; this migration does not touch the filesystem.
DELETE `duplicate` FROM `Recipes` `duplicate`
JOIN (
    SELECT `name`, MIN(`id`) AS `id` FROM `Recipes` GROUP BY `name`
) `survivor` ON `survivor`.`name` = `duplicate`.`name`
WHERE `duplicate`.`id` <> `survivor`.`id`;

-- Dedupe: tags. Recipes keep their tagging, so the junction rows are repointed at the surviving tag
-- before the losing tags are deleted, rather than cascade-deleted with them.
UPDATE `RecipeTags` `recipeTag`
JOIN `Tags` `duplicate` ON `duplicate`.`id` = `recipeTag`.`tagId`
JOIN (
    SELECT `name`, MIN(`id`) AS `id` FROM `Tags` GROUP BY `name`
) `survivor` ON `survivor`.`name` = `duplicate`.`name`
SET `recipeTag`.`tagId` = `survivor`.`id`
WHERE `recipeTag`.`tagId` <> `survivor`.`id`;

DELETE `duplicate` FROM `Tags` `duplicate`
JOIN (
    SELECT `name`, MIN(`id`) AS `id` FROM `Tags` GROUP BY `name`
) `survivor` ON `survivor`.`name` = `duplicate`.`name`
WHERE `duplicate`.`id` <> `survivor`.`id`;

-- Dedupe: ingredients. Both tables referencing an ingredient are repointed, otherwise deleting the
-- loser would cascade away recipe lines and scraped shop prices that are still wanted.
UPDATE `RecipeIngredients` `recipeIngredient`
JOIN `Ingredients` `duplicate` ON `duplicate`.`id` = `recipeIngredient`.`ingredientId`
JOIN (
    SELECT `name`, MIN(`id`) AS `id` FROM `Ingredients` GROUP BY `name`
) `survivor` ON `survivor`.`name` = `duplicate`.`name`
SET `recipeIngredient`.`ingredientId` = `survivor`.`id`
WHERE `recipeIngredient`.`ingredientId` <> `survivor`.`id`;

UPDATE `ShopProductPrices` `shopProductPrice`
JOIN `Ingredients` `duplicate` ON `duplicate`.`id` = `shopProductPrice`.`ingredientId`
JOIN (
    SELECT `name`, MIN(`id`) AS `id` FROM `Ingredients` GROUP BY `name`
) `survivor` ON `survivor`.`name` = `duplicate`.`name`
SET `shopProductPrice`.`ingredientId` = `survivor`.`id`
WHERE `shopProductPrice`.`ingredientId` <> `survivor`.`id`;

DELETE `duplicate` FROM `Ingredients` `duplicate`
JOIN (
    SELECT `name`, MIN(`id`) AS `id` FROM `Ingredients` GROUP BY `name`
) `survivor` ON `survivor`.`name` = `duplicate`.`name`
WHERE `duplicate`.`id` <> `survivor`.`id`;

-- Dedupe: junction pairs. This runs last because the repointing above can map two rows that pointed
-- at different duplicate parents onto one identical pair.
DELETE `duplicate` FROM `RecipeTags` `duplicate`
JOIN (
    SELECT `recipeId`, `tagId`, MIN(`id`) AS `id`
    FROM `RecipeTags`
    GROUP BY `recipeId`, `tagId`
) `survivor`
    ON `survivor`.`recipeId` = `duplicate`.`recipeId`
   AND `survivor`.`tagId` = `duplicate`.`tagId`
WHERE `duplicate`.`id` <> `survivor`.`id`;

-- RecipeIngredients.recipeId and ingredientId are nullable, so the join uses the null-safe `<=>`.
-- Plain `=` yields NULL for an unlinked row and would leave it undeleted, while GROUP BY does treat
-- NULLs as one group - the mismatch would silently skip exactly the rows the index cannot key.
DELETE `duplicate` FROM `RecipeIngredients` `duplicate`
JOIN (
    SELECT `recipeId`, `ingredientId`, MIN(`id`) AS `id`
    FROM `RecipeIngredients`
    GROUP BY `recipeId`, `ingredientId`
) `survivor`
    ON `survivor`.`recipeId` <=> `duplicate`.`recipeId`
   AND `survivor`.`ingredientId` <=> `duplicate`.`ingredientId`
WHERE `duplicate`.`id` <> `survivor`.`id`;

-- CreateIndex
CREATE UNIQUE INDEX `IX_Recipes_Name` ON `Recipes`(`name`);

-- CreateIndex
CREATE UNIQUE INDEX `IX_Ingredients_Name` ON `Ingredients`(`name`);

-- CreateIndex
CREATE UNIQUE INDEX `IX_Tags_Name` ON `Tags`(`name`);

-- CreateIndex
CREATE UNIQUE INDEX `IX_RecipeTags_Recipe_Tag` ON `RecipeTags`(`recipeId`, `tagId`);

-- CreateIndex
CREATE UNIQUE INDEX `IX_RecipeIngredients_Recipe_Ingredient` ON `RecipeIngredients`(`recipeId`, `ingredientId`);
