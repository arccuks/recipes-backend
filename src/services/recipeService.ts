import { recipeImageModel } from "../models/recipeImageModel";
import { recipeIngredientModel } from "../models/recipeIngredientModel";
import { Recipe, RecipeInput, recipeModel } from "../models/recipeModel";
import { recipeTagModel } from "../models/recipeTagsModel";
import { deleteRecipeImageFiles, syncRecipeImages } from "./recipeImageService";

const linkRecipeContent = async (
    recipeId: number,
    input: RecipeInput,
): Promise<void> => {
    await Promise.all(
        input.recipeIngredients.map((recipeIngredient) =>
            recipeIngredientModel.create({ ...recipeIngredient, recipeId }),
        ),
    );

    await Promise.all(
        input.recipeTags.map((recipeTag) =>
            recipeTagModel.create({ ...recipeTag, recipeId }),
        ),
    );

    await syncRecipeImages(recipeId, input.recipeImages);
};

export const removeRecipeWithImages = async (id: number): Promise<void> => {
    const recipeImages = await recipeImageModel.findMany({ recipeId: id });

    await recipeModel.remove(id);
    await deleteRecipeImageFiles(recipeImages);
};

export const createRecipe = async (input: RecipeInput): Promise<Recipe> => {
    const recipe = await recipeModel.create(input);

    try {
        await linkRecipeContent(recipe.id, input);
    } catch (error) {
        await removeRecipeWithImages(recipe.id);
        throw error;
    }

    return (await recipeModel.getById(recipe.id))!;
};
