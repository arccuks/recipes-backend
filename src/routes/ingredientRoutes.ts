import express from "express";
import { authenticateJWT } from "../middleware/authMiddleware";
import { Ingredient, ingredientModel } from "../models/ingredientModel";
import { isDuplicateEntryError } from "../services/prismaErrorService";

const router = express.Router();
router.use(authenticateJWT);

const duplicateIngredientMessage =
    "An ingredient with this name already exists";

// Create a new ingredient
router.post("/create", async (req, res) => {
    const newIngredient: Ingredient = {
        ...req.body,
    };

    if (!newIngredient.name) {
        return res.status(400).json({ message: "Ingredient name is required" });
    }

    try {
        const ingredient = await ingredientModel.create(newIngredient);
        res.status(201).json(ingredient);
    } catch (err) {
        if (isDuplicateEntryError(err)) {
            return res
                .status(409)
                .json({ message: duplicateIngredientMessage });
        }

        console.error(err);
        res.status(500).json({ message: "Error creating ingredient" });
    }
});

// Get an ingredient by ID
router.post("/:id", async (req, res) => {
    const ingredient = await ingredientModel.getById(Number(req.params.id));

    if (!ingredient) {
        return res.status(404).json({ message: "Ingredient not found" });
    }

    res.status(200).json(ingredient);
});

// Get all ingredients
router.post("/", async (req, res) => {
    try {
        const ingredients = await ingredientModel.getAll();
        res.status(200).json(ingredients);
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: "Error retrieving ingredients" });
    }
});

// Update an ingredient
router.put("/:id", async (req, res) => {
    const updatedIngredient = req.body as Ingredient;

    try {
        const ingredient = await ingredientModel.update({
            ...updatedIngredient,
            id: Number(req.params.id),
        });
        res.status(200).json(ingredient);
    } catch (err) {
        if (isDuplicateEntryError(err)) {
            return res
                .status(409)
                .json({ message: duplicateIngredientMessage });
        }

        console.error(err);
        res.status(500).json({ message: "Error updating ingredient" });
    }
});

// Delete an ingredient
router.delete("/:id", async (req, res) => {
    const { id } = req.params;

    try {
        await ingredientModel.remove(parseInt(id));
        res.status(200).json({ message: "Ingredient deleted successfully" });
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: "Error deleting ingredient" });
    }
});

export default router;
