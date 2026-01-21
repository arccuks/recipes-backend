// src/models/ingredientModel.ts
import { Tables } from "../enums/Tables";
import { create, getAll, getById, remove, update } from "./baseModel";
import { getRecipesByIngredientId, Recipe } from "./recipeModel";

export interface Ingredient {
    id: number;
    name: string;
    recipes?: Recipe[];
}

export const getIngredientById = async (
    id: number
): Promise<Ingredient | undefined> => {
    return getById<Ingredient>(Tables.Ingredients, id);
};

export const getIngredients = async (): Promise<Ingredient[]> => {
    const ingredients = await getAll<Ingredient>(Tables.Ingredients);
    for (const ingredient of ingredients) {
        ingredient.recipes = await getRecipesByIngredientId(ingredient.id);
    }
    return ingredients;
};

export const createIngredient = async (
    ingredient: Ingredient
): Promise<Ingredient | undefined> => {
    const id = await create<Ingredient>(Tables.Ingredients, ingredient, [
        "name",
    ]);
    return getIngredientById(id);
};

export const updateIngredient = async (
    ingredient: Ingredient
): Promise<Ingredient | undefined> => {
    await update<Ingredient>(Tables.Ingredients, ingredient, "id", ["name"]);
    return getIngredientById(ingredient.id);
};

export const deleteIngredient = async (id: number | string): Promise<void> => {
    await remove(Tables.Ingredients, id);
};
