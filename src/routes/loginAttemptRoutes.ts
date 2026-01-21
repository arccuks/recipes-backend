import express from "express";
import { authenticateJWT } from "../middleware/authMiddleware";
import {
    getLoginAttemptById,
    getLoginAttempts,
} from "../models/loginAttemptModel";
import { deleteTag } from "../models/tagModel";

const router = express.Router();
router.use(authenticateJWT);

router.post("/:id", async (req, res) => {
    const item = await getLoginAttemptById(Number(req.params.id));

    if (!item) {
        return res.status(404).json({ message: "Entry not found" });
    }

    res.status(200).json(item);
});

router.post("", async (req, res) => {
    try {
        const tags = await getLoginAttempts();
        res.status(200).json(tags);
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: "Error retrieving login attempts" });
    }
});

router.delete("/:id", async (req, res) => {
    const { id } = req.params;

    try {
        await deleteTag(Number(id));
        res.status(200).json({ message: "Tag deleted successfully" });
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: "Error deleting tag" });
    }
});

export default router;
