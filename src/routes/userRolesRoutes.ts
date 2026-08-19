import express from "express";
import { Roles } from "../enums/Roles";
import { authenticateJWT, authorizeRole } from "../middleware/authMiddleware";
import { UserRole, userRoleModel } from "../models/userRoleModel";
import { ResponseApp } from "./authRoutes";

const router = express.Router();
router.use(authenticateJWT, authorizeRole(Roles.admin));

// Create a new user
router.post<string, string, ResponseApp, UserRole>(
    "/assign",
    async (req, res) => {
        const newUserRole = req.body;

        try {
            await userRoleModel.create(newUserRole);
            res.status(200).json({ message: "Loma pievienota" });
        } catch {
            res.status(500).json({ message: "Lomu neizdevās pievienot" });
        }
    }
);

router.post<string, string, ResponseApp, UserRole>(
    "/remove",
    async (req, res) => {
        const newUserRole = req.body;

        try {
            await userRoleModel.remove(newUserRole.id);
            res.status(200).json({ message: "Loma dzēsta" });
        } catch {
            res.status(500).json({ message: "Lomu neizdevās dzēst" });
        }
    }
);

export default router;
