import express from "express";
import { authenticateJWT } from "../middleware/authMiddleware";
import { getRecipeImagesByRecipeId } from "../models/recipeImageModel";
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
    RecipeInput,
    updateRecipe,
} from "../models/recipeModel";
import {
    createRecipeTag,
    deleteRecipeTag,
    getRecipeTagsByRecipeId,
} from "../models/recipeTagsModel";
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
        const recipe = await createRecipe(newRecipe);

        newRecipe.recipeIngredients.forEach(
            (recipeIngredient) => (recipeIngredient.recipeId = recipe.id)
        );
        newRecipe.recipeTags.forEach(
            (recipeTag) => (recipeTag.recipeId = recipe.id)
        );

        await Promise.all(
            newRecipe.recipeIngredients.map(createRecipeIngredient)
        );
        await Promise.all(newRecipe.recipeTags.map(createRecipeTag));
        await syncRecipeImages(recipe.id, newRecipe.recipeImages);

        res.status(201).json(await getRecipeById(recipe.id));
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
    const updatedRecipe = req.body as RecipeInput;

    if (exceedsRecipeImageLimit(updatedRecipe.recipeImages)) {
        return res.status(400).json({ message: tooManyImagesMessage });
    }

    try {
        const existingRecipeIngredients = await getRecipeIngredientsByRecipeId(
            updatedRecipe.id
        );

        await Promise.all(
            updatedRecipe.recipeIngredients.map((recipeIngredient) => {
                const exists = existingRecipeIngredients.find(
                    (eri) => eri.ingredientId === recipeIngredient.ingredientId
                );

                return exists
                    ? updateRecipeIngredient({
                          ...recipeIngredient,
                          id: exists.id,
                      })
                    : createRecipeIngredient(recipeIngredient);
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
                .map((ei) => deleteRecipeIngredient(ei.id))
        );

        const existingTags = await getRecipeTagsByRecipeId(updatedRecipe.id);

        await Promise.all(
            updatedRecipe.recipeTags
                .filter(
                    (rt) => !existingTags.find((ert) => ert.tagId === rt.tagId)
                )
                .map(createRecipeTag)
        );

        await Promise.all(
            existingTags
                .filter(
                    (ei) =>
                        !updatedRecipe.recipeTags.find(
                            (iri) => iri.tagId === ei.tagId
                        )
                )
                .map((ei) => deleteRecipeTag(ei.id))
        );

        await syncRecipeImages(updatedRecipe.id, updatedRecipe.recipeImages);

        const recipe = await updateRecipe(updatedRecipe);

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
        const recipeImages = await getRecipeImagesByRecipeId(id);

        await deleteRecipe(id);
        await deleteRecipeImageFiles(recipeImages);

        res.status(200).json({ message: "Recipe deleted successfully" });
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: "Error deleting recipe" });
    }
});

export default router;
