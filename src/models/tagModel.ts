import { Tables } from "../enums/Tables";
import { create, getAll, getById, remove, update } from "./baseModel";
import { getRecipesByTagId, Recipe } from "./recipeModel";

export interface Tag {
    id: number;
    name: string;
    recipes?: Recipe[];
}

// Get a single tag by ID
export const getTagById = async (id: number): Promise<Tag | undefined> => {
    return getById<Tag>(Tables.Tags, id);
};

// Get all tags
export const getTags = async (): Promise<Tag[]> => {
    const tags = await getAll<Tag>(Tables.Tags);
    for (const tag of tags) {
        tag.recipes = await getRecipesByTagId(tag.id);
    }
    return tags;
};

// Create a new tag
export const createTag = async (tag: Tag): Promise<Tag | undefined> => {
    await create<Tag>(Tables.Tags, tag, ["id", "name"]);
    return await getTagById(tag.id);
};

// Update an existing tag
export const updateTag = async (tag: Tag): Promise<Tag | undefined> => {
    await update<Tag>(Tables.Tags, tag, "id", ["name"]);

    return await getTagById(tag.id);
};

// Delete a tag by ID
export const deleteTag = async (id: number | string): Promise<void> => {
    await remove(Tables.Tags, id);
};
