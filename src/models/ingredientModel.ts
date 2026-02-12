import prisma from "../config/prisma";
import type { Recipes } from "../generated/prisma";

export interface Ingredient {
    id: number;
    name: string;
    recipes?: Pick<Recipes, "name" | "description" | "duration" | "portion">[];
}

type RecipePreview = NonNullable<Ingredient["recipes"]>[number];

const flattenRecipes = (
    recipeIngredients: { recipe: RecipePreview | null }[],
): RecipePreview[] =>
    recipeIngredients
        .map((ri) => ri.recipe)
        .filter((r): r is RecipePreview => r !== null);

export const getIngredientById = async (
    id: number,
): Promise<Ingredient | null> => {
    const ingredient = await prisma.ingredients.findUnique({
        where: { id },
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
    });

    if (!ingredient) return null;

    return {
        id: ingredient.id,
        name: ingredient.name,
        recipes: flattenRecipes(ingredient.recipeIngredients),
    };
};

export const getIngredients = async (): Promise<Ingredient[]> => {
    const ingredients = await prisma.ingredients.findMany({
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
    });

    return ingredients.map((ingredient) => ({
        id: ingredient.id,
        name: ingredient.name,
        recipes: flattenRecipes(ingredient.recipeIngredients),
    }));
};

export const createIngredient = async (
    ingredient: Pick<Ingredient, "name">,
): Promise<Ingredient> => {
    return prisma.ingredients.create({
        data: { name: ingredient.name },
    });
};

export const updateIngredient = async (
    ingredient: Pick<Ingredient, "id" | "name">,
): Promise<Ingredient> => {
    return prisma.ingredients.update({
        where: { id: ingredient.id },
        data: { name: ingredient.name },
    });
};

export const deleteIngredient = async (id: number): Promise<void> => {
    await prisma.ingredients.delete({ where: { id } });
};
