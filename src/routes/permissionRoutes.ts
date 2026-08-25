import express from "express";
import { Roles } from "../enums/Roles";
import { authenticateJWT, authorizeRole } from "../middleware/authMiddleware";
import { Permission, permissionModel } from "../models/permissionModel";

const router = express.Router();
router.use(authenticateJWT, authorizeRole(Roles.admin));

// Create a new permission
router.post("/create", async (req, res) => {
    const newPermission = req.body as Permission;

    if (!newPermission?.code || !newPermission?.name) {
        return res.status(400).json({ message: "All fields are required" });
    }

    const permissionExisting = await permissionModel.getByCode(
        newPermission.code,
    );

    if (permissionExisting?.id) {
        return res.status(400).json({ message: "Permission already exists" });
    }

    try {
        const permission = await permissionModel.create(newPermission);
        res.status(200).json(permission);
    } catch (err) {
        console.log(err);
        res.status(500).json({ message: "Error creating permission" });
    }
});

router.post("/", async (req, res) => {
    try {
        const permissions = await permissionModel.getAll();
        res.status(200).json(permissions);
    } catch (err) {
        console.log(err);
        res.status(500).json({ message: "Error retrieving permissions" });
    }
});

// Get permission by ID
router.post("/:id", async (req, res) => {
    const permissionId = parseInt(req.params.id);
    const permission = await permissionModel.getById(permissionId);
    res.status(200).json(permission);
});

// Update permission
router.put("/:id", async (req, res) => {
    const updatedPermission = req.body as Permission;
    try {
        const permission = await permissionModel.update({
            ...updatedPermission,
            id: Number(req.params.id),
        });
        res.status(200).json(permission);
    } catch (err) {
        console.log(err);
        res.status(500).json({ message: "Error updating permission" });
    }
});

// Delete permission
router.delete("/:id", async (req, res) => {
    const permissionId = Number(req.params.id);
    try {
        await permissionModel.remove(permissionId);
        res.status(200).json({ message: "Permission deleted successfully" });
    } catch (err) {
        console.log(err);
        res.status(500).json({ message: "Error deleting permission" });
    }
});

export default router;
