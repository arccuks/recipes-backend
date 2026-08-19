import prisma from "../config/prisma";
import type { Prisma } from "../generated/prisma";

export interface RecipeImage {
    id: number;
    recipeId: number;
    path: string;
    sortOrder: number;
}

export interface RecipeImageInput {
    id?: number;
    imageData?: string;
}

export const recipeImagesInSortOrder = {
    orderBy: { sortOrder: "asc" },
} satisfies Prisma.RecipeImagesFindManyArgs;

export const getRecipeImagesByRecipeId = async (
    recipeId: number,
): Promise<RecipeImage[]> => {
    return prisma.recipeImages.findMany({
        where: { recipeId },
        ...recipeImagesInSortOrder,
    });
};

export const createRecipeImage = async (
    recipeImage: Pick<RecipeImage, "recipeId" | "path" | "sortOrder">,
): Promise<void> => {
    await prisma.recipeImages.create({
        data: {
            recipeId: recipeImage.recipeId,
            path: recipeImage.path,
            sortOrder: recipeImage.sortOrder,
        },
    });
};

export const updateRecipeImageSortOrder = async (
    id: number,
    sortOrder: number,
): Promise<void> => {
    await prisma.recipeImages.update({
        where: { id },
        data: { sortOrder },
    });
};

export const deleteRecipeImage = async (id: number): Promise<void> => {
    await prisma.recipeImages.delete({ where: { id } });
};
