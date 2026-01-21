import prisma from "../config/prisma";
import { getIngredientById, Ingredient } from "./ingredientModel";

export interface RecipeIngredient {
    id: number;
    recipeId: number | null;
    ingredientId: number | null;
    amount: number;
    uom: string;
    ingredient?: Ingredient | null;
}

export const getRecipeIngredientsByRecipeId = async (
    recipeId: number
): Promise<RecipeIngredient[]> => {
    const recipeIngredients = await prisma.recipeIngredients.findMany({
        where: { recipeId },
        orderBy: { ingredientId: "asc" },
        include: { ingredient: true },
    });

    return recipeIngredients.map((ri) => ({
        id: ri.id,
        recipeId: ri.recipeId,
        ingredientId: ri.ingredientId,
        amount: ri.amount,
        uom: ri.uom,
        ingredient: ri.ingredient,
    }));
};

export const getRecipeIngredientById = async (
    id: number
): Promise<RecipeIngredient | null> => {
    return prisma.recipeIngredients.findUnique({ where: { id } });
};

export const updateRecipeIngredient = async (
    recipeIngredient: Pick<RecipeIngredient, "id" | "amount" | "uom">
): Promise<RecipeIngredient | null> => {
    return prisma.recipeIngredients.update({
        where: { id: recipeIngredient.id },
        data: {
            amount: recipeIngredient.amount,
            uom: recipeIngredient.uom,
        },
    });
};

export const deleteRecipeIngredient = async (id: number): Promise<void> => {
    await prisma.recipeIngredients.delete({ where: { id } });
};

export const createRecipeIngredient = async (
    recipeIngredient: Pick<
        RecipeIngredient,
        "recipeId" | "ingredientId" | "amount" | "uom"
    >
): Promise<void> => {
    await prisma.recipeIngredients.create({
        data: {
            recipeId: recipeIngredient.recipeId,
            ingredientId: recipeIngredient.ingredientId,
            amount: recipeIngredient.amount,
            uom: recipeIngredient.uom,
        },
    });
};
