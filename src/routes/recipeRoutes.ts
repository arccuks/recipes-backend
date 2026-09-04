import express from "express";
import { authenticateJWT } from "../middleware/authMiddleware";
import { recipeIngredientModel } from "../models/recipeIngredientModel";
import { RecipeInput, recipeModel } from "../models/recipeModel";
import { recipeTagModel } from "../models/recipeTagsModel";
import {
    exceedsRecipeImageLimit,
    MAX_RECIPE_IMAGES,
    syncRecipeImages,
} from "../services/recipeImageService";
import { isDuplicateEntryError } from "../services/prismaErrorService";
import { createRecipe, removeRecipeWithImages } from "../services/recipeService";

const router = express.Router();
router.use(authenticateJWT);

const tooManyImagesMessage = `Maximum ${MAX_RECIPE_IMAGES} images per recipe`;
const duplicateRecipeMessage = "A recipe with this name already exists";

// Create a new recipe
router.post("/create", async (req, res) => {
    const newRecipe: RecipeInput = {
        ...req.body,
    };

    if (!newRecipe.name || !newRecipe.description) {
        return res.status(400).json({ message: "All fields are required" });
    }

    if (exceedsRecipeImageLimit(newRecipe.recipeImages)) {
        return res.status(400).json({ message: tooManyImagesMessage });
    }

    try {
        res.status(201).json(await createRecipe(newRecipe));
    } catch (err) {
        if (isDuplicateEntryError(err)) {
            return res.status(409).json({ message: duplicateRecipeMessage });
        }

        console.error(err);
        res.status(500).json({ message: "Error creating recipe" });
    }
});

// Get a recipe by ID
router.post("/:id", async (req, res) => {
    const recipe = await recipeModel.getById(Number(req.params.id));

    if (!recipe) {
        return res.status(404).json({ message: "Recipe not found" });
    }

    res.status(200).json(recipe);
});

// Get all recipes
router.post("", async (req, res) => {
    try {
        const recipes = await recipeModel.search(req.body);
        res.status(200).json(recipes);
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: "Error retrieving recipes" });
    }
});

// Update a recipe
router.put("/:id", async (req, res) => {
    const updatedRecipe = {
        ...req.body,
        id: Number(req.params.id),
    } as RecipeInput;

    if (exceedsRecipeImageLimit(updatedRecipe.recipeImages)) {
        return res.status(400).json({ message: tooManyImagesMessage });
    }

    try {
        const existingRecipeIngredients = await recipeIngredientModel.findMany({
            recipeId: updatedRecipe.id,
        });

        await Promise.all(
            updatedRecipe.recipeIngredients.map((recipeIngredient) => {
                const exists = existingRecipeIngredients.find(
                    (eri) => eri.ingredientId === recipeIngredient.ingredientId
                );

                return exists
                    ? recipeIngredientModel.update({
                          ...recipeIngredient,
                          id: exists.id,
                      })
                    : recipeIngredientModel.create(recipeIngredient);
            })
        );

        await Promise.all(
            existingRecipeIngredients
                .filter(
                    (ei) =>
                        !updatedRecipe.recipeIngredients.find(
                            (iri) => iri.ingredientId === ei.ingredientId
                        )
                )
                .map((ei) => recipeIngredientModel.remove(ei.id))
        );

        const existingTags = await recipeTagModel.findMany({
            recipeId: updatedRecipe.id,
        });

        await Promise.all(
            updatedRecipe.recipeTags
                .filter(
                    (rt) => !existingTags.find((ert) => ert.tagId === rt.tagId)
                )
                .map((rt) => recipeTagModel.create(rt))
        );

        await Promise.all(
            existingTags
                .filter(
                    (ei) =>
                        !updatedRecipe.recipeTags.find(
                            (iri) => iri.tagId === ei.tagId
                        )
                )
                .map((ei) => recipeTagModel.remove(ei.id))
        );

        await syncRecipeImages(updatedRecipe.id, updatedRecipe.recipeImages);

        const recipe = await recipeModel.update(updatedRecipe);

        res.status(200).json(recipe);
    } catch (err) {
        if (isDuplicateEntryError(err)) {
            return res.status(409).json({ message: duplicateRecipeMessage });
        }

        console.error(err);
        res.status(500).json({ message: "Error updating recipe" });
    }
});

// Delete a recipe
router.delete("/:id", async (req, res) => {
    const id = Number(req.params.id);

    try {
        await removeRecipeWithImages(id);

        res.status(200).json({ message: "Recipe deleted successfully" });
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: "Error deleting recipe" });
    }
});

export default router;
