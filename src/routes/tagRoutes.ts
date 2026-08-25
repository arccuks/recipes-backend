import express from "express";
import { authenticateJWT } from "../middleware/authMiddleware";
import { Tag, tagModel } from "../models/tagModel";

const router = express.Router();
router.use(authenticateJWT);

// Create a new tag
router.post("/create", async (req, res) => {
    const newTag: Tag = {
        ...req.body,
    };

    if (!newTag.name) {
        return res.status(400).json({ message: "Tag name is required" });
    }

    try {
        const tag = await tagModel.create(newTag);
        res.status(201).json(tag);
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: "Error creating tag" });
    }
});

// Get a tag by ID
router.post("/:id", async (req, res) => {
    const tag = await tagModel.getById(Number(req.params.id));

    if (!tag) {
        return res.status(404).json({ message: "Tag not found" });
    }

    res.status(200).json(tag);
});

// Get all tags
router.post("", async (req, res) => {
    try {
        const tags = await tagModel.getAll();
        res.status(200).json(tags);
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: "Error retrieving tags" });
    }
});

// Update a tag
router.put("/:id", async (req, res) => {
    const updatedTag = req.body as Tag;

    try {
        const tag = await tagModel.update({
            ...updatedTag,
            id: Number(req.params.id),
        });
        res.status(200).json(tag);
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: "Error updating tag" });
    }
});

// Delete a tag
router.delete("/:id", async (req, res) => {
    const { id } = req.params;

    try {
        await tagModel.remove(Number(id));
        res.status(200).json({ message: "Tag deleted successfully" });
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: "Error deleting tag" });
    }
});

export default router;
