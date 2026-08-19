import prisma from "../config/prisma";
import type { Prisma } from "../generated/prisma";
import { createModel } from "./base/modelFactory";
import type { Ingredient } from "./ingredientModel";

export interface RecipeIngredient {
    id: number;
    recipeId: number | null;
    ingredientId: number | null;
    amount: number;
    uom: string;
    ingredient?: Ingredient | null;
}

const withIngredient = {
    include: { ingredient: true },
} satisfies Prisma.RecipeIngredientsDefaultArgs;

const byIngredientId = {
    orderBy: { ingredientId: "asc" },
} satisfies Prisma.RecipeIngredientsFindManyArgs;

export const recipeIngredientsWithIngredient = {
    ...withIngredient,
    ...byIngredientId,
};

export type RecipeIngredientRow = Prisma.RecipeIngredientsGetPayload<
    typeof withIngredient
>;

const toRecipeIngredient = (row: RecipeIngredientRow): RecipeIngredient => ({
    ...row,
    amount: row.amount.toNumber(),
});

export const toRecipeIngredients = (
    rows: RecipeIngredientRow[],
): RecipeIngredient[] => rows.map(toRecipeIngredient);

export const recipeIngredientModel = createModel({
    delegate: prisma.recipeIngredients,
    args: withIngredient,
    listArgs: byIngredientId,
    toEntity: toRecipeIngredient,
    createFields: ["recipeId", "ingredientId", "amount", "uom"],
    updateFields: ["amount", "uom"],
});
