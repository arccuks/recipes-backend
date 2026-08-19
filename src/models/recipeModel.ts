import prisma from "../config/prisma";
import type { Prisma } from "../generated/prisma";
import { Ingredient } from "./ingredientModel";
import {
    recipeImagesInSortOrder,
    RecipeImage,
    RecipeImageInput,
} from "./recipeImageModel";
import {
    recipeIngredientsWithIngredient,
    RecipeIngredient,
    toRecipeIngredients,
} from "./recipeIngredientModel";
import { recipeTagsWithTag, RecipeTag, toRecipeTags } from "./recipeTagsModel";
import { Tag } from "./tagModel";

export interface Recipe {
    id: number;
    name: string;
    description: string;
    duration: number;
    portion: number;
    recipeIngredients: RecipeIngredient[];
    recipeTags: RecipeTag[];
    recipeImages: RecipeImage[];
}

export interface RecipeInput extends Omit<Recipe, "recipeImages"> {
    recipeImages?: RecipeImageInput[];
}

export interface RecipeSearch {
    name?: string;
    description?: string;
    durationMin?: number;
    durationMax?: number;
    ingredients?: Ingredient[];
    tags?: Tag[];
}

const withRecipeRelations = {
    recipeIngredients: recipeIngredientsWithIngredient,
    recipeTags: recipeTagsWithTag,
    recipeImages: recipeImagesInSortOrder,
} satisfies Prisma.RecipesInclude;

type RecipeRow = Prisma.RecipesGetPayload<{
    include: typeof withRecipeRelations;
}>;

const toRecipe = ({
    recipeIngredients,
    recipeTags,
    recipeImages,
    ...recipe
}: RecipeRow): Recipe => ({
    ...recipe,
    recipeIngredients: toRecipeIngredients(recipeIngredients),
    recipeTags: toRecipeTags(recipeTags),
    recipeImages,
});

export const getRecipeById = async (id: number): Promise<Recipe | null> => {
    const recipe = await prisma.recipes.findUnique({
        where: { id },
        include: withRecipeRelations,
    });

    return recipe ? toRecipe(recipe) : null;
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

    const recipes = await prisma.recipes.findMany({
        where,
        include: withRecipeRelations,
    });

    return recipes.map(toRecipe);
};

export const createRecipe = async (
    recipe: Pick<Recipe, "name" | "description" | "duration" | "portion">,
): Promise<Recipe> => {
    const created = await prisma.recipes.create({
        data: {
            name: recipe.name,
            description: recipe.description,
            duration: recipe.duration,
            portion: recipe.portion,
        },
        include: withRecipeRelations,
    });

    return toRecipe(created);
};

export const updateRecipe = async (
    recipe: Pick<
        Recipe,
        "id" | "name" | "description" | "duration" | "portion"
    >,
): Promise<Recipe> => {
    const updated = await prisma.recipes.update({
        where: { id: recipe.id },
        data: {
            name: recipe.name,
            description: recipe.description,
            duration: recipe.duration,
            portion: recipe.portion,
        },
        include: withRecipeRelations,
    });

    return toRecipe(updated);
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
