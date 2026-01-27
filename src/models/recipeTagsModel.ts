import prisma from "../config/prisma";
import type { Tag } from "./tagModel";

export interface RecipeTag {
    id: number;
    recipeId: number | null;
    tagId: number | null;
    tag?: Tag | null;
}

export const getRecipeTagsByRecipeId = async (
    recipeId: number,
): Promise<RecipeTag[]> => {
    const recipeTags = await prisma.recipeTags.findMany({
        where: { recipeId },
        include: { tag: true },
    });

    return recipeTags.map((rt) => ({
        id: rt.id,
        recipeId: rt.recipeId,
        tagId: rt.tagId,
        tag: rt.tag,
    }));
};

export const createRecipeTag = async (
    recipeTag: Pick<RecipeTag, "recipeId" | "tagId">,
): Promise<void> => {
    await prisma.recipeTags.create({
        data: {
            recipeId: recipeTag.recipeId,
            tagId: recipeTag.tagId,
        },
    });
};

export const deleteRecipeTag = async (id: number): Promise<void> => {
    await prisma.recipeTags.delete({ where: { id } });
};
