import prisma from "../config/prisma";
import type { Prisma } from "../generated/prisma";
import { Ingredient } from "./ingredientModel";
import {
    getRecipeIngredientsByRecipeId,
    RecipeIngredient,
} from "./recipeIngredientModel";
import { getRecipeTagsByRecipeId, RecipeTag } from "./recipeTagsModel";
import { Tag } from "./tagModel";

export interface Recipe {
    id: number;
    name: string;
    description: string;
    duration: number;
    portion: number;
    recipeIngredients: RecipeIngredient[];
    recipeTags: RecipeTag[];
    image?: string | null;
    imageData?: string;
}

export interface RecipeSearch {
    name?: string;
    description?: string;
    durationMin?: number;
    durationMax?: number;
    ingredients?: Ingredient[];
    tags?: Tag[];
}

export const getRecipeById = async (id: number): Promise<Recipe | null> => {
    const recipe = await prisma.recipes.findUnique({ where: { id } });

    if (!recipe) {
        return null;
    }

    const recipeIngredients = await getRecipeIngredientsByRecipeId(recipe.id);
    const recipeTags = await getRecipeTagsByRecipeId(recipe.id);

    return { ...recipe, recipeIngredients, recipeTags };
};

export const getRecipes = async (
    searchParams: RecipeSearch,
): Promise<Recipe[]> => {
    const where: Prisma.RecipesWhereInput = {};

    if (searchParams.name) {
        where.name = { contains: searchParams.name };
    }

    if (searchParams.description) {
        where.description = { contains: searchParams.description };
    }

    if (searchParams.durationMin !== undefined) {
        where.duration = {
            ...(where.duration as object),
            gte: searchParams.durationMin,
        };
    }

    if (searchParams.durationMax !== undefined) {
        where.duration = {
            ...(where.duration as object),
            lte: searchParams.durationMax,
        };
    }

    if (searchParams.ingredients && searchParams.ingredients.length > 0) {
        where.recipeIngredients = {
            some: {
                ingredient: {
                    name: { in: searchParams.ingredients.map((i) => i.name) },
                },
            },
        };
    }

    if (searchParams.tags && searchParams.tags.length > 0) {
        where.recipeTags = {
            some: {
                tag: {
                    name: { in: searchParams.tags.map((t) => t.name) },
                },
            },
        };
    }

    try {
        const recipes = await prisma.recipes.findMany({ where });

        const recipesExtended = await Promise.all(
            recipes.map(async (recipe) => {
                const recipeIngredients = await getRecipeIngredientsByRecipeId(
                    recipe.id,
                );
                const recipeTags = await getRecipeTagsByRecipeId(recipe.id);
                return { ...recipe, recipeIngredients, recipeTags };
            }),
        );

        return recipesExtended;
    } catch (error) {
        console.log(error);
        return [];
    }
};

export const createRecipe = async (
    recipe: Pick<
        Recipe,
        "name" | "description" | "duration" | "portion" | "image"
    >,
): Promise<Recipe | null> => {
    const createdRecipe = await prisma.recipes.create({
        data: {
            name: recipe.name,
            description: recipe.description,
            duration: recipe.duration,
            portion: recipe.portion,
            image: recipe.image,
        },
    });

    return getRecipeById(createdRecipe.id);
};

export const updateRecipe = async (
    recipe: Pick<
        Recipe,
        "id" | "name" | "description" | "duration" | "portion" | "image"
    >,
): Promise<Recipe | null> => {
    await prisma.recipes.update({
        where: { id: recipe.id },
        data: {
            name: recipe.name,
            description: recipe.description,
            duration: recipe.duration,
            portion: recipe.portion,
            image: recipe.image,
        },
    });

    return getRecipeById(recipe.id);
};

export const deleteRecipe = async (id: number): Promise<void> => {
    await prisma.recipes.delete({ where: { id } });
};

export const getRecipesByTagId = async (
    tagId: number,
): Promise<Pick<Recipe, "name" | "description" | "duration" | "portion">[]> => {
    const recipeTags = await prisma.recipeTags.findMany({
        where: { tagId },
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
    });

    return recipeTags
        .filter((rt) => rt.recipe !== null)
        .map((rt) => rt.recipe!);
};

export const getRecipesByIngredientId = async (
    ingredientId: number,
): Promise<Pick<Recipe, "name" | "description" | "duration" | "portion">[]> => {
    const recipeIngredients = await prisma.recipeIngredients.findMany({
        where: { ingredientId },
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
    });

    return recipeIngredients
        .filter((ri) => ri.recipe !== null)
        .map((ri) => ri.recipe!);
};
