import { dbPromise } from "../config/database";
import { Tables } from "../enums/Tables";
import { create, remove } from "./baseModel";
import { Recipe } from "./recipeModel";
import { Tag, getTagById } from "./tagModel";

export interface RecipeTag {
    id: number;
    recipeId: number;
    tagId: number;
    ingredient?: Tag;
    recipe?: Recipe;
}

export const getRecipeTagsByRecipeId = async (
    recipeId: number
): Promise<RecipeTag[]> => {
    const db = await dbPromise;
    const recipeTags = await db.all<RecipeTag[]>(
        `SELECT * FROM ${Tables.RecipeTags} WHERE recipeId = ?`,
        [recipeId]
    );

    const recipeTagsExtended = await Promise.all(
        recipeTags.map(async (recipeTag) => {
            const tag = await getTagById(recipeTag.tagId);
            return { ...recipeTag, tag };
        })
    );

    return recipeTagsExtended;
};

export const createRecipeTag = async (recipeTag: RecipeTag) => {
    await create<RecipeTag>(Tables.RecipeTags, recipeTag, [
        "recipeId",
        "tagId",
    ]);
};

export const deleteRecipeTag = async (id: number): Promise<void> => {
    await remove(Tables.RecipeTags, id);
};
