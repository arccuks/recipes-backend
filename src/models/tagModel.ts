import prisma from "../config/prisma";
import type { Prisma, Recipes } from "../generated/prisma";
import { createModel } from "./base/modelFactory";

export interface Tag {
    id: number;
    name: string;
    recipes?: Pick<Recipes, "name" | "description" | "duration" | "portion">[];
}

const withRecipes = {
    include: {
        recipeTags: {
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
} satisfies Prisma.TagsDefaultArgs;

type TagRow = Prisma.TagsGetPayload<typeof withRecipes>;

const toTag = ({ recipeTags, ...tag }: TagRow): Tag => ({
    ...tag,
    recipes: recipeTags.map((recipeTag) => recipeTag.recipe),
});

export const tagModel = createModel({
    delegate: prisma.tags,
    args: withRecipes,
    toEntity: toTag,
    createFields: ["name"],
});
