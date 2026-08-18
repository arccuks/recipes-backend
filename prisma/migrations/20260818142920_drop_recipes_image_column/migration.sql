-- CopyData: catch images written by the previous release between this migration and the one before it.
INSERT INTO `RecipeImages` (`recipeId`, `path`, `sortOrder`)
SELECT `r`.`id`, REPLACE(`r`.`image`, CHAR(92), '/'), 0
FROM `Recipes` `r`
LEFT JOIN `RecipeImages` `ri` ON `ri`.`recipeId` = `r`.`id`
WHERE `r`.`image` IS NOT NULL AND `r`.`image` <> '' AND `ri`.`id` IS NULL;

-- AlterTable
ALTER TABLE `Recipes` DROP COLUMN `image`;
