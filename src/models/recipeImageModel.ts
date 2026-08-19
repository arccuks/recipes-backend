import prisma from "../config/prisma";
import type { Prisma, RecipeImages } from "../generated/prisma";
import { createModel } from "./base/modelFactory";

export type RecipeImage = RecipeImages;

export interface RecipeImageInput {
    id?: number;
    imageData?: string;
}

export const recipeImagesInSortOrder = {
    orderBy: { sortOrder: "asc" },
} satisfies Prisma.RecipeImagesFindManyArgs;

export const recipeImageModel = createModel({
    delegate: prisma.recipeImages,
    listArgs: recipeImagesInSortOrder,
    toEntity: (recipeImage: RecipeImage) => recipeImage,
    createFields: ["recipeId", "path", "sortOrder"],
    updateFields: ["sortOrder"],
});
