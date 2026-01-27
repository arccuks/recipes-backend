import express from "express";
import { Id } from "../enums/Id";
import { Roles } from "../enums/Roles";
import { authenticateJWT, authorizeRole } from "../middleware/authMiddleware";
import {
    deleteUserRefreshTokenByUserIdAndId,
    getUserRefreshTokenByUserId,
} from "../models/userRefreshTokenModel";
import { UserRole } from "../models/userRoleModel";
import { ResponseApp } from "./authRoutes";

const router = express.Router();
router.use(authenticateJWT, authorizeRole(Roles.admin));

// Get user devices
router.post<string, Id>("/:id", async (req, res) => {
    const userId = parseInt(req.params.id);
    try {
        const users = await getUserRefreshTokenByUserId(userId);
        res.status(200).json(
            users?.map((userRefreshToken) => ({
                id: userRefreshToken.id,
                device: userRefreshToken.deviceInfo,
                lastLogin: userRefreshToken.lastUsed,
                firstLogin: userRefreshToken.createdAt,
            }))
        );
    } catch (err) {
        console.log(err);
        res.status(500).json({ message: "Error retrieving users" });
    }
});

router.delete<string, Id, ResponseApp, UserRole>(
    "/:userId/:id",
    async (req, res) => {
        const userId = parseInt(req.params.userId);
        const id = parseInt(req.params.id);

        try {
            await deleteUserRefreshTokenByUserIdAndId(userId, id);
            res.status(200).json({ message: "Loma dzēsta" });
        } catch {
            res.status(500).json({ message: "Lomu neizdevās dzēst" });
        }
    }
);

export default router;
