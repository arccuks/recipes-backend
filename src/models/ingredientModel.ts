import prisma from "../config/prisma";
import type { Prisma, Recipes } from "../generated/prisma";
import { createModel } from "./base/modelFactory";

export interface Ingredient {
    id: number;
    name: string;
    recipes?: Pick<Recipes, "name" | "description" | "duration" | "portion">[];
}

const withRecipes = {
    include: {
        recipeIngredients: {
            include: {
                recipe: {
                    select: {
                        id: true,
                        name: true,
                        description: true,
                        duration: true,
                        portion: true,
                    },
                },
            },
        },
    },
} satisfies Prisma.IngredientsDefaultArgs;

type IngredientRow = Prisma.IngredientsGetPayload<typeof withRecipes>;

const toIngredient = ({
    recipeIngredients,
    ...ingredient
}: IngredientRow): Ingredient => ({
    ...ingredient,
    recipes: recipeIngredients
        .map((recipeIngredient) => recipeIngredient.recipe)
        .filter((recipe) => !!recipe),
});

export const ingredientModel = createModel({
    delegate: prisma.ingredients,
    args: withRecipes,
    toEntity: toIngredient,
    createFields: ["name"],
});
