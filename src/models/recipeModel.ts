import prisma from "../config/prisma";
import type { Prisma } from "../generated/prisma";
import { createModel } from "./base/modelFactory";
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

export type RecipeFields = Pick<
    Recipe,
    "name" | "description" | "duration" | "portion"
>;

const withRecipeRelations = {
    include: {
        recipeIngredients: recipeIngredientsWithIngredient,
        recipeTags: recipeTagsWithTag,
        recipeImages: recipeImagesInSortOrder,
    },
} satisfies Prisma.RecipesDefaultArgs;

type RecipeRow = Prisma.RecipesGetPayload<typeof withRecipeRelations>;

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

const base = createModel({
    delegate: prisma.recipes,
    args: withRecipeRelations,
    toEntity: toRecipe,
    createFields: ["name", "description", "duration", "portion"],
});

const toRecipeSearchWhere = (
    searchParams: RecipeSearch,
): Prisma.RecipesWhereInput => {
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

    return where;
};

const search = (searchParams: RecipeSearch): Promise<Recipe[]> =>
    base.findMany(toRecipeSearchWhere(searchParams));

const recipePreviewSelect = {
    name: true,
    description: true,
    duration: true,
    portion: true,
} satisfies Prisma.RecipesSelect;

const getByTagId = async (tagId: number): Promise<RecipeFields[]> => {
    const recipeTags = await prisma.recipeTags.findMany({
        where: { tagId },
        include: { recipe: { select: recipePreviewSelect } },
    });

    return recipeTags
        .filter((recipeTag) => recipeTag.recipe !== null)
        .map((recipeTag) => recipeTag.recipe!);
};

const getByIngredientId = async (
    ingredientId: number,
): Promise<RecipeFields[]> => {
    const recipeIngredients = await prisma.recipeIngredients.findMany({
        where: { ingredientId },
        include: { recipe: { select: recipePreviewSelect } },
    });

    return recipeIngredients
        .filter((recipeIngredient) => recipeIngredient.recipe !== null)
        .map((recipeIngredient) => recipeIngredient.recipe!);
};

export const recipeModel = {
    ...base,
    search,
    getByTagId,
    getByIngredientId,
};
