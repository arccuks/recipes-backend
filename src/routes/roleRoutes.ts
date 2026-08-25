import express from "express";
import { Roles } from "../enums/Roles";
import { authenticateJWT, authorizeRole } from "../middleware/authMiddleware";
import { Role, roleModel } from "../models/roleModel";
import { rolePermissionModel } from "../models/rolePermissions";

const router = express.Router();
router.use(authenticateJWT, authorizeRole(Roles.admin));

router.post("/create", async (req, res) => {
    const newRole = req.body as Role;

    if (!newRole) {
        return res.status(400).json({ message: "Missing data" });
    }

    if (!newRole.code || !newRole.name) {
        return res.status(400).json({ message: "All fields are required" });
    }

    const roleExisting = await roleModel.getByCode(newRole.code);

    if (roleExisting?.id) {
        res.status(400).json({ message: "Role already exists" });
        return;
    }

    try {
        const role = await roleModel.create(newRole);
        res.status(200).json(role);
    } catch (err) {
        console.log(err);
        res.status(500).json({ message: "Error creating role" });
    }
});

router.post("", async (req, res) => {
    const roles = await roleModel.getAll();
    res.status(200).json(roles);
});

router.post("/:id", async (req, res) => {
    const roleId = Number(req.params.id);
    const role = await roleModel.getById(roleId);
    res.status(200).json(role);
});

router.put("/:id", async (req, res) => {
    const role = await roleModel.update({
        ...req.body,
        id: Number(req.params.id),
    });
    res.status(200).json(role);
});

router.delete("/:id", async (req, res) => {
    const roleId = Number(req.params.id);
    const role = await roleModel.remove(roleId);
    res.status(200).json(role);
});

router.get("/:id/permissions", async (req, res) => {
    const roleId = Number(req.params.id);
    try {
        const userRoles = await rolePermissionModel.getPermissionsByRoleId(roleId);
        res.status(200).json(userRoles);
    } catch (err) {
        console.log(err);
        res.status(500).json({ message: "Error deleting user" });
    }
});

export default router;
