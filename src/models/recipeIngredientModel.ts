import prisma from "../config/prisma";
import type { Prisma } from "../generated/prisma";
import { Ingredient } from "./ingredientModel";

export interface RecipeIngredient {
    id: number;
    recipeId: number | null;
    ingredientId: number | null;
    amount: number;
    uom: string;
    ingredient?: Ingredient | null;
}

export const recipeIngredientsWithIngredient = {
    orderBy: { ingredientId: "asc" },
    include: { ingredient: true },
} satisfies Prisma.RecipeIngredientsFindManyArgs;

export type RecipeIngredientRow = Prisma.RecipeIngredientsGetPayload<{
    include: { ingredient: true };
}>;

export const toRecipeIngredients = (
    rows: RecipeIngredientRow[],
): RecipeIngredient[] =>
    rows.map((row) => ({
        id: row.id,
        recipeId: row.recipeId,
        ingredientId: row.ingredientId,
        amount: row.amount.toNumber(),
        uom: row.uom,
        ingredient: row.ingredient,
    }));

export const getRecipeIngredientsByRecipeId = async (
    recipeId: number,
): Promise<RecipeIngredient[]> => {
    const recipeIngredients = await prisma.recipeIngredients.findMany({
        where: { recipeId },
        ...recipeIngredientsWithIngredient,
    });

    return toRecipeIngredients(recipeIngredients);
};

export const getRecipeIngredientById = async (
    id: number,
): Promise<RecipeIngredient | null> => {
    const ri = await prisma.recipeIngredients.findUnique({ where: { id } });
    if (!ri) return null;
    return {
        ...ri,
        amount: ri.amount.toNumber(),
    };
};

export const updateRecipeIngredient = async (
    recipeIngredient: Pick<RecipeIngredient, "id" | "amount" | "uom">,
): Promise<RecipeIngredient | null> => {
    const ri = await prisma.recipeIngredients.update({
        where: { id: recipeIngredient.id },
        data: {
            amount: recipeIngredient.amount,
            uom: recipeIngredient.uom,
        },
    });
    return {
        ...ri,
        amount: ri.amount.toNumber(),
    };
};

export const deleteRecipeIngredient = async (id: number): Promise<void> => {
    await prisma.recipeIngredients.delete({ where: { id } });
};

export const createRecipeIngredient = async (
    recipeIngredient: Pick<
        RecipeIngredient,
        "recipeId" | "ingredientId" | "amount" | "uom"
    >,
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
