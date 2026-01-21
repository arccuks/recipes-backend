import { dbPromise } from "../config/database";
import { getIngredientById, Ingredient } from "./ingredientModel";
import { Recipe } from "./recipeModel";

export interface RecipeIngredient {
    id: number;
    recipeId: number;
    ingredientId: number;
    amount: number;
    uom: string;
    ingredient?: Ingredient;
    recipe?: Recipe;
}

export const getRecipeIngredientsByRecipeId = async (
    recipeId: number
): Promise<RecipeIngredient[]> => {
    const db = await dbPromise;
    const recipeIngredients = await db.all<RecipeIngredient[]>(
        "SELECT * FROM RecipeIngredients WHERE recipeId = ? ORDER BY ingredientId",
        [recipeId]
    );

    const recipeIngredientsExtended = await Promise.all(
        recipeIngredients.map(async (recipeIngredient) => {
            const ingredient = await getIngredientById(
                recipeIngredient.ingredientId
            );
            return { ...recipeIngredient, ingredient };
        })
    );

    return recipeIngredientsExtended;
};

export const getRecipeIngredientById = async (
    id: number
): Promise<RecipeIngredient | undefined> => {
    const db = await dbPromise;
    const recipeIngredients = await db.get<RecipeIngredient>(
        "SELECT * FROM RecipeIngredients WHERE id = ?",
        [id]
    );

    return recipeIngredients;
};

export const updateRecipeIngredient = async (
    recipeIngredient: RecipeIngredient
): Promise<RecipeIngredient | undefined> => {
    const db = await dbPromise;

    await db.run(
        "UPDATE RecipeIngredients SET amount = ?, uom = ? WHERE id = ?",
        [recipeIngredient.amount, recipeIngredient.uom, recipeIngredient.id]
    );

    return await getRecipeIngredientById(recipeIngredient.id);
};

export const deleteRecipeIngredient = async (id: number): Promise<void> => {
    const db = await dbPromise;
    await db.run("DELETE FROM RecipeIngredients WHERE id = ?", [id]);
};

export const createRecipeIngredient = async (
    recipeIngredient: RecipeIngredient
) => {
    const db = await dbPromise;
    await db.run(
        "INSERT INTO RecipeIngredients (recipeId, ingredientId, amount, uom) VALUES (?,?,?,?)",
        [
            recipeIngredient.recipeId,
            recipeIngredient.ingredientId,
            recipeIngredient.amount,
            recipeIngredient.uom,
        ]
    );
};
