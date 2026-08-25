import express from "express";
import { authenticateJWT } from "../middleware/authMiddleware";
import { recipeImageModel } from "../models/recipeImageModel";
import { recipeIngredientModel } from "../models/recipeIngredientModel";
import { RecipeInput, recipeModel } from "../models/recipeModel";
import { recipeTagModel } from "../models/recipeTagsModel";
import {
    deleteRecipeImageFiles,
    exceedsRecipeImageLimit,
    MAX_RECIPE_IMAGES,
    syncRecipeImages,
} from "../services/recipeImageService";

const router = express.Router();
router.use(authenticateJWT);

const tooManyImagesMessage = `Maximum ${MAX_RECIPE_IMAGES} images per recipe`;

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
        const recipe = await recipeModel.create(newRecipe);

        newRecipe.recipeIngredients.forEach(
            (recipeIngredient) => (recipeIngredient.recipeId = recipe.id)
        );
        newRecipe.recipeTags.forEach(
            (recipeTag) => (recipeTag.recipeId = recipe.id)
        );

        await Promise.all(
            newRecipe.recipeIngredients.map((recipeIngredient) =>
                recipeIngredientModel.create(recipeIngredient)
            )
        );
        await Promise.all(
            newRecipe.recipeTags.map((recipeTag) =>
                recipeTagModel.create(recipeTag)
            )
        );
        await syncRecipeImages(recipe.id, newRecipe.recipeImages);

        res.status(201).json(await recipeModel.getById(recipe.id));
    } catch (err) {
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
        console.error(err);
        res.status(500).json({ message: "Error updating recipe" });
    }
});

// Delete a recipe
router.delete("/:id", async (req, res) => {
    const id = Number(req.params.id);

    try {
        const recipeImages = await recipeImageModel.findMany({ recipeId: id });

        await recipeModel.remove(id);
        await deleteRecipeImageFiles(recipeImages);

        res.status(200).json({ message: "Recipe deleted successfully" });
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: "Error deleting recipe" });
    }
});

export default router;
