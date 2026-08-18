-- CreateTable
CREATE TABLE `RecipeImages` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `recipeId` INTEGER NOT NULL,
    `path` VARCHAR(255) NOT NULL,
    `sortOrder` INTEGER NOT NULL DEFAULT 0,

    INDEX `FK_RecipeImages_Recipes`(`recipeId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `RecipeImages` ADD CONSTRAINT `FK_RecipeImages_Recipes` FOREIGN KEY (`recipeId`) REFERENCES `Recipes`(`id`) ON DELETE CASCADE ON UPDATE RESTRICT;

-- CopyData: every existing Recipes.image becomes the first carousel image.
-- CHAR(92) is a backslash: paths written by a Windows dev box are normalized to URL separators.
INSERT INTO `RecipeImages` (`recipeId`, `path`, `sortOrder`)
SELECT `r`.`id`, REPLACE(`r`.`image`, CHAR(92), '/'), 0
FROM `Recipes` `r`
LEFT JOIN `RecipeImages` `ri` ON `ri`.`recipeId` = `r`.`id`
WHERE `r`.`image` IS NOT NULL AND `r`.`image` <> '' AND `ri`.`id` IS NULL;
