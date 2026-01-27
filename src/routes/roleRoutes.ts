import express from "express";
import { Id } from "../enums/Id";
import { Roles } from "../enums/Roles";
import { authenticateJWT, authorizeRole } from "../middleware/authMiddleware";
import {
    createRole,
    deleteRole,
    getRoleByCode,
    getRoleById,
    getRoles,
    Role,
    updateRole,
} from "../models/roleModel";
import { getRolePermissionsByRoleId } from "../models/rolePermissions";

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

    const roleExisting = await getRoleByCode(newRole.code);

    if (roleExisting?.id) {
        res.status(400).json({ message: "Role already exists" });
        return;
    }

    try {
        const role = await createRole(newRole);
        res.status(200).json(role);
    } catch (err) {
        console.log(err);
        res.status(500).json({ message: "Error creating role" });
    }
});

router.post("", async (req, res) => {
    const roles = await getRoles();
    res.status(200).json(roles);
});

router.post<string, Id>("/:id", async (req, res) => {
    const roleId = Number(req.params.id);
    const role = await getRoleById(roleId);
    res.status(200).json(role);
});

router.put("/:id", async (req, res) => {
    const role = await updateRole(req.body);
    res.status(200).json(role);
});

router.delete("/:id", async (req, res) => {
    const roleId = Number(req.params.id);
    const role = await deleteRole(roleId);
    res.status(200).json(role);
});

router.get("/:id/permissions", async (req, res) => {
    const roleId = Number(req.params.id);
    try {
        const userRoles = await getRolePermissionsByRoleId(roleId);
        res.status(200).json(userRoles);
    } catch (err) {
        console.log(err);
        res.status(500).json({ message: "Error deleting user" });
    }
});

export default router;
