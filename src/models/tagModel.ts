import prisma from "../config/prisma";
import type { Recipes } from "../generated/prisma";

export interface Tag {
    id: number;
    name: string;
    recipes?: Pick<Recipes, "name" | "description" | "duration" | "portion">[];
}

export const getTagById = async (id: number): Promise<Tag | null> => {
    return prisma.tags.findUnique({ where: { id } });
};

export const getTags = async (): Promise<Tag[]> => {
    const tags = await prisma.tags.findMany({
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
    });

    return tags.map((tag) => ({
        id: tag.id,
        name: tag.name,
        recipes: tag.recipeTags
            .map((rt) => rt.recipe)
            .filter((r): r is NonNullable<typeof r> => r !== null),
    }));
};

export const createTag = async (tag: Pick<Tag, "name">): Promise<Tag> => {
    return prisma.tags.create({
        data: { name: tag.name },
    });
};

export const updateTag = async (
    tag: Pick<Tag, "id" | "name">,
): Promise<Tag> => {
    return prisma.tags.update({
        where: { id: tag.id },
        data: { name: tag.name },
    });
};

export const deleteTag = async (id: number): Promise<void> => {
    await prisma.tags.delete({ where: { id } });
};
