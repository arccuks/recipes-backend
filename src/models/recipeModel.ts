import { dbPromise } from "../config/database";
import { Ingredient } from "./ingredientModel";
import {
    getRecipeIngredientsByRecipeId,
    RecipeIngredient,
} from "./recipeIngredientModel";
import { getRecipeTagsByRecipeId, RecipeTag } from "./recipeTagsModel";
import { Tag } from "./tagModel";

export interface Recipe {
    id: number;
    name: string;
    description: string;
    duration: number;
    portion: number;
    recipeIngredients: RecipeIngredient[];
    recipeTags: RecipeTag[];
    image?: string;
    imageData?: string;
}

export interface RecipeSearch {
    name?: string;
    description?: string;
    durationMin?: number;
    durationMax?: number;
    ingredients?: Ingredient[];
    tags?: Tag[];
}

// Get a single recipe by ID
export const getRecipeById = async (
    id: number
): Promise<Recipe | undefined> => {
    const db = await dbPromise;
    const recipe = await db.get<Recipe>("SELECT * FROM Recipes WHERE id = ?", [
        id,
    ]);

    if (!recipe) {
        throw new Error("Recipe not found");
    }

    const recipeIngredients = await getRecipeIngredientsByRecipeId(recipe.id);
    const recipeTags = await getRecipeTagsByRecipeId(recipe.id);

    return { ...recipe, recipeIngredients, recipeTags };
};

// Get all recipes
export const getRecipes = async (
    searchParams: RecipeSearch
): Promise<Recipe[]> => {
    const db = await dbPromise;

    let query = "SELECT r.* FROM Recipes r "; // 1=1 makes adding conditions easier
    const params: any[] = [];

    if (searchParams.ingredients && searchParams.ingredients.length > 0) {
        query += `
            JOIN RecipeIngredients ri ON r.id = ri.recipeId
            JOIN Ingredients i ON ri.ingredientId = i.id`;
    }

    if (searchParams.tags && searchParams.tags.length > 0) {
        query += `
            JOIN RecipeTags rt ON r.id = rt.recipeId
            JOIN Tags t ON rt.tagId = t.id`;
    }

    query += " WHERE 1=1";

    // Dynamic conditions
    if (searchParams.name) {
        query += " AND LOWER(name) LIKE LOWER(?)";
        params.push(`%${searchParams.name}%`);
    }

    if (searchParams.description) {
        query += " AND description LIKE ?";
        params.push(`%${searchParams.description}%`);
    }

    if (searchParams.durationMin !== undefined) {
        query += " AND duration >= ?";
        params.push(searchParams.durationMin);
    }

    if (searchParams.durationMax !== undefined) {
        query += " AND duration <= ?";
        params.push(searchParams.durationMax);
    }

    if (searchParams.ingredients && searchParams.ingredients.length > 0) {
        query += ` AND i.name IN (${searchParams.ingredients
            .map(() => "?")
            .join(", ")})
        `;
        params.push(...searchParams.ingredients.map((ing) => ing.name));
    }

    if (searchParams.tags && searchParams.tags.length > 0) {
        query += ` AND t.name IN (${searchParams.tags
            .map(() => "?")
            .join(", ")})`;
        params.push(...searchParams.tags.map((tag) => tag.name));
    }

    // Execute query with dynamic parameters
    try {
        const recipes = await db.all<Recipe[]>(query, params);

        const recipesExtended = await Promise.all(
            recipes.map(async (recipe) => {
                const recipeIngredients = await getRecipeIngredientsByRecipeId(
                    recipe.id
                );
                const recipeTags = await getRecipeTagsByRecipeId(recipe.id);
                return { ...recipe, recipeIngredients, recipeTags };
            })
        );
        return recipesExtended;
    } catch (error) {
        console.log(error);
        return [];
    }
};

export const createRecipe = async (
    recipe: Recipe
): Promise<Recipe | undefined> => {
    const db = await dbPromise;
    const result = await db.run(
        "INSERT INTO Recipes (name, description, duration, portion, image) VALUES (?, ?, ?, ?, ?)",
        [
            recipe.name,
            recipe.description,
            recipe.duration,
            recipe.portion,
            recipe.image,
        ]
    );

    if (!result.lastID) {
        throw new Error("Failed recipe insert");
    }

    return await getRecipeById(result.lastID);
};

// Update an existing recipe
export const updateRecipe = async (
    recipe: Recipe
): Promise<Recipe | undefined> => {
    const db = await dbPromise;
    await db.run(
        "UPDATE Recipes SET name = ?, description = ?, duration = ?, portion = ?, image = ? WHERE id = ?",
        [
            recipe.name,
            recipe.description,
            recipe.duration,
            recipe.portion,
            recipe.image,
            recipe.id,
        ]
    );

    return await getRecipeById(recipe.id);
};

// Delete a recipe by ID
export const deleteRecipe = async (id: number): Promise<void> => {
    const db = await dbPromise;
    await db.run("DELETE FROM Recipes WHERE id = ?", [id]);
};

export const getRecipesByTagId = async (tagId: number): Promise<Recipe[]> => {
    const db = await dbPromise;
    const recipes = await db.all<Recipe[]>(
        `SELECT name, description, duration, portion
         FROM Recipes r
         JOIN RecipeTags ur ON r.id = ur.recipeId
         WHERE ur.tagId = ?`,
        [tagId]
    );

    return recipes;
};

export const getRecipesByIngredientId = async (
    ingredientId: number
): Promise<Recipe[]> => {
    const db = await dbPromise;
    const recipes = await db.all<Recipe[]>(
        `SELECT name, description, duration, portion
         FROM Recipes r
         JOIN RecipeIngredients ur ON r.id = ur.recipeId
         WHERE ur.ingredientId = ?`,
        [ingredientId]
    );

    return recipes;
};
