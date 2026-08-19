import prisma from "../config/prisma";
import type { Prisma } from "../generated/prisma";
import type { Tag } from "./tagModel";

export interface RecipeTag {
    id: number;
    recipeId: number;
    tagId: number;
    tag?: Tag | null;
}

export const recipeTagsWithTag = {
    include: { tag: true },
} satisfies Prisma.RecipeTagsFindManyArgs;

export type RecipeTagRow = Prisma.RecipeTagsGetPayload<{
    include: { tag: true };
}>;

export const toRecipeTags = (rows: RecipeTagRow[]): RecipeTag[] =>
    rows.map((row) => ({
        id: row.id,
        recipeId: row.recipeId,
        tagId: row.tagId,
        tag: row.tag,
    }));

export const getRecipeTagsByRecipeId = async (
    recipeId: number,
): Promise<RecipeTag[]> => {
    const recipeTags = await prisma.recipeTags.findMany({
        where: { recipeId },
        ...recipeTagsWithTag,
    });

    return toRecipeTags(recipeTags);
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
