import prisma from "../config/prisma";
import type { Prisma } from "../generated/prisma";
import { createModel } from "./base/modelFactory";
import type { Tag } from "./tagModel";

export interface RecipeTag {
    id: number;
    recipeId: number;
    tagId: number;
    tag?: Tag | null;
}

export const recipeTagsWithTag = {
    include: { tag: true },
} satisfies Prisma.RecipeTagsDefaultArgs;

export type RecipeTagRow = Prisma.RecipeTagsGetPayload<
    typeof recipeTagsWithTag
>;

const toRecipeTag = (row: RecipeTagRow): RecipeTag => row;

export const toRecipeTags = (rows: RecipeTagRow[]): RecipeTag[] =>
    rows.map(toRecipeTag);

export const recipeTagModel = createModel({
    delegate: prisma.recipeTags,
    args: recipeTagsWithTag,
    toEntity: toRecipeTag,
    createFields: ["recipeId", "tagId"],
});
