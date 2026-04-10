import express from "express";
import { authenticateJWT } from "../middleware/authMiddleware";
import { getPriceComparison } from "../services/priceComparisonService";

const router = express.Router();
router.use(authenticateJWT);

router.post("/:ingredientId", async (req, res) => {
    const ingredientId = Number(req.params.ingredientId);

    if (!Number.isInteger(ingredientId) || ingredientId <= 0) {
        return res.status(400).json({ message: "Invalid ingredient id" });
    }

    try {
        const result = await getPriceComparison(ingredientId);
        if (!result) {
            return res.status(404).json({ message: "Ingredient not found" });
        }
        res.status(200).json(result);
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: "Error fetching price comparison" });
    }
});

export default router;
