import prisma from "../config/prisma";
import type { Recipes } from "../generated/prisma";

export interface Ingredient {
    id: number;
    name: string;
    recipes?: Pick<Recipes, "name" | "description" | "duration" | "portion">[];
}

export const getIngredientById = async (
    id: number,
): Promise<Ingredient | null> => {
    return prisma.ingredients.findUnique({ where: { id } });
};

export const getIngredients = async (): Promise<Ingredient[]> => {
    const ingredients = await prisma.ingredients.findMany({
        include: {
            recipeIngredients: {
                include: {
                    recipe: {
                        select: {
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
        recipes: ingredient.recipeIngredients
            .map((ri) => ri.recipe)
            .filter((r): r is NonNullable<typeof r> => r !== null),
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
