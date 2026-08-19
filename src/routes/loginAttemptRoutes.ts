import express from "express";
import { authenticateJWT } from "../middleware/authMiddleware";
import { loginAttemptModel } from "../models/loginAttemptModel";

const router = express.Router();
router.use(authenticateJWT);

router.post("/:id", async (req, res) => {
    const item = await loginAttemptModel.getById(Number(req.params.id));

    if (!item) {
        return res.status(404).json({ message: "Entry not found" });
    }

    res.status(200).json(item);
});

router.post("", async (req, res) => {
    try {
        const tags = await loginAttemptModel.getAll();
        res.status(200).json(tags);
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: "Error retrieving login attempts" });
    }
});

router.delete("/:id", async (req, res) => {
    const { id } = req.params;

    try {
        await loginAttemptModel.remove(Number(id));
        res.status(200).json({
            message: "Login attempt deleted successfully",
        });
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: "Error deleting login attempt" });
    }
});

export default router;
