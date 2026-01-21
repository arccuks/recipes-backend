import express from "express";
import { Roles } from "../enums/Roles";
import { authenticateJWT, authorizeRole } from "../middleware/authMiddleware";
import {
    createRolePermission,
    deleteRolePermissions,
    RolePermission,
} from "../models/rolePermissions";
import { ResponseApp } from "./authRoutes";

const router = express.Router();
router.use(authenticateJWT, authorizeRole(Roles.admin));

// Create a new user
router.post<string, string, ResponseApp, RolePermission>(
    "/assign",
    async (req, res) => {
        const newRolePermission = req.body;

        try {
            await createRolePermission(newRolePermission);
            res.status(200).json({ message: "Tiesība pievienota" });
        } catch {
            res.status(500).json({ message: "Tiesība neizdevās pievienot" });
        }
    }
);

router.post<string, string, ResponseApp, RolePermission>(
    "/remove",
    async (req, res) => {
        const rolePermission = req.body;

        try {
            await deleteRolePermissions(rolePermission);
            res.status(200).json({ message: "Tiesība dzēsta" });
        } catch {
            res.status(500).json({ message: "Tiesību neizdevās dzēst" });
        }
    }
);

export default router;
