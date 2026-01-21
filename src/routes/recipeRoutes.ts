import express from "express";
import { Id } from "../enums/Id";
import { authenticateJWT } from "../middleware/authMiddleware";
import {
    createRecipeIngredient,
    deleteRecipeIngredient,
    getRecipeIngredientsByRecipeId,
    updateRecipeIngredient,
} from "../models/recipeIngredientModel";
import {
    createRecipe,
    deleteRecipe,
    getRecipeById,
    getRecipes,
    Recipe,
    updateRecipe,
} from "../models/recipeModel";
import {
    createRecipeTag,
    deleteRecipeTag,
    getRecipeTagsByRecipeId,
} from "../models/recipeTagsModel";
import { deleteFile, saveFileToFileSystem } from "../services/fileService";

const router = express.Router();
router.use(authenticateJWT);

// Create a new recipe
router.post("/create", async (req, res) => {
    const newRecipe: Recipe = {
        ...req.body,
    };

    if (!newRecipe.name || !newRecipe.description) {
        return res.status(400).json({ message: "All fields are required" });
    }

    try {
        if (newRecipe.imageData) {
            newRecipe.image = await saveFileToFileSystem(newRecipe.imageData);
        }

        const recipe = await createRecipe(newRecipe);

        if (!recipe) {
            res.status(400).json({ message: "Error creating recipe" });
            return;
        }

        newRecipe.recipeIngredients.forEach(
            (recipeIngredient) => (recipeIngredient.recipeId = recipe.id)
        );
        newRecipe.recipeTags.forEach(
            (recipeTag) => (recipeTag.recipeId = recipe.id)
        );

        newRecipe.recipeIngredients.forEach(createRecipeIngredient);
        newRecipe.recipeTags.forEach(createRecipeTag);

        res.status(201).json(recipe);
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: "Error creating recipe" });
    }
});

// Get a recipe by ID
router.post("/:id", async (req, res) => {
    const recipe = await getRecipeById(Number(req.params.id));

    if (!recipe) {
        return res.status(404).json({ message: "Recipe not found" });
    }

    res.status(200).json(recipe);
});

// Get all recipes
router.post("", async (req, res) => {
    try {
        const recipes = await getRecipes(req.body);
        res.status(200).json(recipes);
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: "Error retrieving recipes" });
    }
});

// Update a recipe
router.put("/:id", async (req, res) => {
    const updatedRecipe = req.body as Recipe;

    const existingRecipe = await getRecipeById(updatedRecipe.id);

    if (existingRecipe?.image && updatedRecipe.imageData) {
        deleteFile(existingRecipe.image);
    }

    if (updatedRecipe.imageData) {
        updatedRecipe.image = await saveFileToFileSystem(
            updatedRecipe.imageData
        );
    }

    if (existingRecipe?.image && !updatedRecipe.image) {
        deleteFile(existingRecipe.image);
    }

    try {
        const existingRecipeIngredients = await getRecipeIngredientsByRecipeId(
            updatedRecipe.id
        );

        updatedRecipe.recipeIngredients.forEach((recipeIngredient) => {
            const exists = existingRecipeIngredients.find(
                (eri) => eri.ingredientId === recipeIngredient.ingredientId
            );

            if (exists) {
                updateRecipeIngredient(recipeIngredient);
            } else {
                createRecipeIngredient(recipeIngredient);
            }
        });

        existingRecipeIngredients.forEach((ei) => {
            if (
                !updatedRecipe.recipeIngredients.find(
                    (iri) => iri.ingredientId === ei.ingredientId
                )
            ) {
                deleteRecipeIngredient(ei.id);
            }
        });

        const existingTags = await getRecipeTagsByRecipeId(updatedRecipe.id);

        updatedRecipe.recipeTags.forEach((rt) => {
            const exists = existingTags.find((ert) => ert.tagId === rt.tagId);

            if (!exists) {
                createRecipeTag(rt);
            }
        });

        existingTags.forEach((ei) => {
            if (
                !updatedRecipe.recipeTags.find((iri) => iri.tagId === ei.tagId)
            ) {
                deleteRecipeTag(ei.id);
            }
        });

        const recipe = await updateRecipe(updatedRecipe);

        if (!recipe) {
            throw new Error("Recipe not found");
        }

        res.status(200).json(recipe);
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: "Error updating recipe" });
    }
});

// Delete a recipe
router.delete<string, Id>("/:id", async (req, res) => {
    const { id } = req.params;

    try {
        const recipe = await getRecipeById(id);

        if (recipe?.image && recipe.imageData) {
            deleteFile(recipe.image);
        }

        await deleteRecipe(id);
        res.status(200).json({ message: "Recipe deleted successfully" });
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: "Error deleting recipe" });
    }
});

export default router;
